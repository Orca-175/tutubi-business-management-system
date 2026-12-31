import type { SupplyOrder, SupplyOrderData, YieldEntry } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { Fragment, useContext, useState } from 'react';
import { BiCheck, BiCheckDouble, BiChevronDown, BiChevronRight, BiChevronUp, BiError, BiSolidBarcode, BiSolidCylinder } from 'react-icons/bi';
import { isItemRemoved, roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';
import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { addSupplyOrderToInventory } from '../../firebase/callable-functions/addSupplyOrderToInventory';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import { canFlagItem } from '../../firebase/mutations/supplyOrderErrors';
import { useMutableTableData } from '../../hooks/useMutableTableData';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatBusinessDate, formatPeso } from '../../utils/helpers/formatting';
import { getSupplyOrderStatus } from '../../utils/helpers/supplyOrderErrors';
import { AddToInventoryDialog } from './AddToInventoryDialog';
import { FlagErrorForm, type ItemToFlag } from './FlagErrorForm';
import { ItemErrorLine } from './ItemErrorLine';

interface SupplyOrdersProps {
  // Switches to the Yield tab with the given yield entry highlighted
  onGoToYield: (yieldEntryId: string) => void;
}

interface SupplyOrdersTableProps {
  onGoToYield: (yieldEntryId: string) => void;
  supplyOrdersData: SupplyOrderData[];
}

export function SupplyOrders({ onGoToYield }: SupplyOrdersProps) {
  const [supplyOrdersData, setSupplyOrdersData] = useState<SupplyOrderData[]>([]);

  const tabledPageValue = useTabledPage(
    collections.supplyOrders,
    getCollectionConverter<SupplyOrder>(),
    'purchaseNumber',
    setSupplyOrdersData,
    20,
    'desc',
  );

  const filterConfig: FilterConfig = {
    normal: [
      {
        field: 'supplierName',
        label: 'Supplier',
        type: 'select',
      },
    ],
    ranged: [
      {
        field: 'orderedAt',
        label: 'Ordered at',
        type: 'date',
      },
    ],
  };

  return (
    <TabledPageContext value={tabledPageValue}>
      <TabledPage
        collectionString={collections.supplyOrders}
        filterConfig={filterConfig}
        setData={setSupplyOrdersData}
      >
        <div className={adminCommon.tableContainer}>
          <SupplyOrdersTable
            onGoToYield={onGoToYield}
            supplyOrdersData={supplyOrdersData}
          />
        </div>
      </TabledPage>
    </TabledPageContext>
  );
}

function SupplyOrdersTable({ onGoToYield, supplyOrdersData }: SupplyOrdersTableProps) {
  // docIds of the supply orders whose item list is expanded
  const [expanded, setExpanded] = useState<string[]>([]);

  // Error from the last table action, shown above the table
  const [actionMessage, setActionMessage] = useState<FormMessage>({ message: '', type: '' });

  const [orderToAdd, setOrderToAdd] = useState<null | SupplyOrderData>(null);

  const { refreshPage } = useContext(TabledPageContext);

  // The flag error dialog opens when itemToFlag is set
  const {
    cleanupDataForDialogs,
    editDataFormRef: flagErrorFormRef,
    originalData: itemToFlag,
    setOriginalData: setItemToFlag,
  } = useMutableTableData<ItemToFlag>();

  // Firestore can't update a single array element, so the whole itemList is
  // rewritten. The transaction reads the latest itemList first so that
  // changes to other items made in the meantime aren't overwritten.
  const confirmItem = async (
    supplyOrderDocId: string,
    itemIndex: number,
    shownItem: SupplyOrder['itemList'][number],
  ) => {
    try {
      const supplyOrderRef = doc(db, collections.supplyOrders, supplyOrderDocId)
        .withConverter(getCollectionConverter<SupplyOrder>());

      await runTransaction(db, async transaction => {
        const supplyOrderSnap = await transaction.get(supplyOrderRef);

        if (!supplyOrderSnap.exists()) {
          throw new Error('Supply order no longer exists.');
        }

        const { itemList } = supplyOrderSnap.data();

        const item = itemList[itemIndex];

        // Confirming means that what arrived matches what's shown, so the item
        // can't have changed since (ex. its error was resolved differently)
        if (
          item.productId !== shownItem.productId ||
          item.quantity !== shownItem.quantity ||
          item.priceCost !== shownItem.priceCost ||
          item.error?.resolution?.type !== shownItem.error?.resolution?.type
        ) {
          throw new Error('The item was changed. Please check it again.');
        }

        // A flagged item is confirmed only once its error is resolved
        if (item.error && !item.error.resolution) {
          throw new Error('The item has an error that needs to be resolved first.');
        }

        if (isItemRemoved(item)) {
          throw new Error('The item was removed from the order.');
        }

        const updatedItemList = itemList.map((item, index) =>
          index === itemIndex ? { ...item, confirmedAt: Timestamp.now(), isConfirmed: true } : item,
        );

        transaction.update(supplyOrderRef, { itemList: updatedItemList });
      });

      setActionMessage({ message: '', type: '' });
      refreshPage();
    } catch (error) {
      // The table is probably out of date
      refreshPage();
      setActionMessage({
        message: `Couldn't confirm ${shownItem.productName}: ${
          error instanceof Error ? error.message : 'Something went wrong.'
        }`,
        type: 'error',
      });
    }
  };

  // The addSupplyOrderToInventory function creates the inventory entries and
  // rechecks the order against the latest data, since the table may be stale
  const addOrderToInventory = async (supplyOrderDocId: string, purchaseNumber: number) => {
    try {
      await addSupplyOrderToInventory(supplyOrderDocId);

      setActionMessage({ message: '', type: '' });
      refreshPage();
    } catch (error) {
      setActionMessage({
        message: `Couldn't add purchase no. ${purchaseNumber} to the inventory: ${
          error instanceof Error ? error.message : 'Something went wrong.'
        }`,
        type: 'error',
      });
    }
  };

  // Goes to the yield entry of a non-pre-cut supply order in the Yield tab,
  // creating the entry first if the order doesn't have one yet. The yield
  // entry shares its docId with the supply order, so an order can't get two
  // yield entries.
  const goToYield = async (supplyOrderDocId: string, purchaseNumber: number) => {
    try {
      const supplyOrderRef = doc(db, collections.supplyOrders, supplyOrderDocId)
        .withConverter(getCollectionConverter<SupplyOrder>());
      const yieldEntryRef = doc(db, collections.yield, supplyOrderDocId)
        .withConverter(getCollectionConverter<YieldEntry>());

      await runTransaction(db, async transaction => {
        const [supplyOrderSnap, yieldEntrySnap] = await Promise.all([
          transaction.get(supplyOrderRef),
          transaction.get(yieldEntryRef),
        ]);

        // An existing entry is just shown, not created again
        if (yieldEntrySnap.exists()) {
          return;
        }

        if (!supplyOrderSnap.exists()) {
          throw new Error('Supply order no longer exists.');
        }

        const supplyOrder = supplyOrderSnap.data();

        // Recheck against the latest data, since the table may be stale
        if (supplyOrder.isPreCut) {
          throw new Error('Pre-cut orders go straight to the inventory.');
        }

        // Removed items don't arrive, and aren't part of the order's total
        const items = supplyOrder.itemList.filter(item => !isItemRemoved(item));

        if (items.length === 0) {
          throw new Error('Every item was removed from the order.');
        }

        if (items.some(item => !item.isConfirmed)) {
          throw new Error('Every item in the order must be confirmed first.');
        }

        // A butchered order should already have a yield entry
        if (supplyOrder.isYielded) {
          throw new Error('The products of this order have already been butchered, but its yield entry is missing.');
        }

        // The yield results stay blank until the yielded products are
        // recorded in the Yield tab
        const yieldEntry: YieldEntry = {
          batchNumber: supplyOrder.batchNumber,
          costRatio: 0,
          createdAt: Timestamp.now(),
          inputQuantity: roundKg(items.reduce((sum, item) => sum + item.quantity, 0)),
          inputTotal: supplyOrder.total,
          isAddedToInventory: false,
          purchaseNumber: supplyOrder.purchaseNumber,
          supplierId: supplyOrder.supplierId,
          supplierName: supplyOrder.supplierName,
          wasteQuantity: 0,
          yieldList: [],
          yieldPercentage: 0,
        };

        transaction.set(yieldEntryRef, yieldEntry);
      });

      onGoToYield(supplyOrderDocId);
    } catch (error) {
      setActionMessage({
        message: `Couldn't send purchase no. ${purchaseNumber} to Yield: ${
          error instanceof Error ? error.message : 'Something went wrong.'
        }`,
        type: 'error',
      });
    }
  };

  if (supplyOrdersData.length === 0) {
    return (
      <div className={adminCommon.dataNotFoundMessage}>
        Data not found.
      </div>
    );
  }

  return (
    <>
      {actionMessage.message !== '' &&
        <div
          className={classNames(
            adminModals.formMessage,
            adminModals.formMessageError,
          )}
        >
          {actionMessage.message}
        </div>
      }

      <table className={adminCommon.tableAdmin}>
      <thead>
        <tr>
          <th>Purchase no.</th>
          <th>Ordered at</th>
          <th>Supplier</th>
          <th>Batch number</th>
          <th>Status</th>
          <th className={adminCommon.tableButtonHeading}>Item list</th>
          <th>Total</th>
          <th className={adminCommon.tableButtonHeading}>Print batch numbers</th>
          <th className={adminCommon.tableButtonHeading}>Add to inventory</th>
          <th className={adminCommon.tableButtonHeading}>Go to Yield</th>
        </tr>
      </thead>

      <tbody>
        {supplyOrdersData.map(supplyOrder => {
          const isExpanded = expanded.includes(supplyOrder.docId);

          const status = getSupplyOrderStatus(supplyOrder);

          // Yield and inventory actions wait until every item is confirmed or
          // removed
          const areItemsSettled = status === 'Ready' || status === 'Done';

          // Only non-pre-cut orders go through Yield. Butchered orders stay
          // enabled so their yield entry can still be viewed.
          const isYieldDisabled = !areItemsSettled || supplyOrder.isPreCut;

          // Only pre-cut orders go straight to the inventory, and only once
          const isAddedToInventory = supplyOrder.itemList.some(item => item.isAddedToInventory);
          const isAddDisabled = status !== 'Ready' || !supplyOrder.isPreCut;

          return (
            <Fragment key={supplyOrder.docId}>
              <tr>
                <td>{supplyOrder.purchaseNumber}</td>
                <td>{formatBusinessDate(supplyOrder.orderedAt.toMillis())}</td>
                <td>{supplyOrder.supplierName}</td>
                <td>{supplyOrder.batchNumber}</td>
                <td>{status}</td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={adminCommon.tableButtonNormal}
                    onClick={event => {
                      event.preventDefault();

                      setExpanded(prev => isExpanded ? (
                        prev.filter(id => id !== supplyOrder.docId)
                      ) : (
                        [...prev, supplyOrder.docId]
                      ));
                    }}
                  >
                    {isExpanded ? <BiChevronUp /> : <BiChevronDown />}
                  </button>
                </td>
                <td>{formatPeso(supplyOrder.total)}</td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={adminCommon.tableButtonOutlined}
                  >
                    <BiSolidBarcode />
                  </button>
                </td>
                <td className={adminCommon.tableButtonCell}>
                  {isAddedToInventory ? (
                    // Done actions are shown as a status, not a button
                    <span className={adminCommon.tableStatusDone}>
                      <BiSolidCylinder />
                    </span>
                  ) : (
                    <button
                      className={classNames(
                        isAddDisabled ?
                          adminCommon.tableButtonOutlinedDisabled :
                          adminCommon.tableButtonOutlined,
                      )}
                      disabled={isAddDisabled}
                      onClick={event => {
                        event.preventDefault();

                        setOrderToAdd(supplyOrder);
                      }}
                    >
                      <BiSolidCylinder />
                    </button>
                  )}
                </td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={classNames(
                      isYieldDisabled ?
                        adminCommon.tableButtonDisabled :
                        adminCommon.tableButtonNormal,
                    )}
                    disabled={isYieldDisabled}
                    onClick={event => {
                      event.preventDefault();

                      goToYield(supplyOrder.docId, supplyOrder.purchaseNumber);
                    }}
                  >
                    <BiChevronRight />
                  </button>
                </td>
              </tr>

              {/* Subtable (item list) */}
              {isExpanded &&
                <tr>
                  <td colSpan={10}>
                    <div className={adminCommon.subtableContainer}>
                      <table>
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Quantity</th>
                            <th>Price cost</th>
                            <th>Total</th>
                            <th>Confirm</th>
                            <th>Flag error</th>
                          </tr>
                        </thead>
                        <tbody>
                          {supplyOrder.itemList.map((item, index) => {
                            const isRemoved = isItemRemoved(item);
                            const isFlagDisabled = !canFlagItem(item);

                            // An item with an error waits until it's resolved
                            const isConfirmItemDisabled = !!item.error && !item.error.resolution;

                            return (
                            <Fragment key={index}>
                            <tr className={classNames(isRemoved && adminCommon.removedRow)}>
                              <td>{item.productName}</td>
                              <td>{item.quantity} kg</td>
                              <td>{formatPeso(item.priceCost)}</td>
                              <td>{formatPeso(item.total)}</td>
                              <td className={adminCommon.tableButtonCell}>
                                {item.isConfirmed ? (
                                  // Done actions are shown as a status, not a button
                                  <span className={adminCommon.tableStatusDone}>
                                    <BiCheckDouble />
                                  </span>
                                ) : !isRemoved && (
                                  <button
                                    className={classNames(
                                      isConfirmItemDisabled ?
                                        adminCommon.tableButtonOutlinedDisabled :
                                        adminCommon.tableButtonOutlined,
                                    )}
                                    disabled={isConfirmItemDisabled}
                                    onClick={event => {
                                      event.preventDefault();

                                      confirmItem(supplyOrder.docId, index, item);
                                    }}
                                  >
                                    <BiCheck />
                                  </button>
                                )}
                              </td>
                              <td className={adminCommon.tableButtonCell}>
                                <button
                                  className={classNames(
                                    isFlagDisabled ?
                                      adminCommon.tableButtonOutlinedDisabled :
                                      adminCommon.tableButtonOutlinedDanger,
                                  )}
                                  disabled={isFlagDisabled}
                                  onClick={event => {
                                    event.preventDefault();

                                    setItemToFlag({
                                      isPreCut: supplyOrder.isPreCut,
                                      item,
                                      itemIndex: index,
                                      supplyOrderDocId: supplyOrder.docId,
                                    });
                                  }}
                                >
                                  <BiError />
                                </button>
                              </td>
                            </tr>

                            {item.error &&
                              <tr>
                                <td colSpan={6}>
                                  <ItemErrorLine
                                    isSettled={item.isConfirmed || status === 'Done'}
                                    item={item}
                                  />
                                </td>
                              </tr>
                            }
                            </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </td>
                </tr>
              }
            </Fragment>
          );
        })}
      </tbody>
      </table>

      {orderToAdd &&
        <AddToInventoryDialog
          items={orderToAdd.itemList.filter(item => !isItemRemoved(item))}
          onAdd={() => addOrderToInventory(orderToAdd.docId, orderToAdd.purchaseNumber)}
          onClose={() => setOrderToAdd(null)}
          purchaseNumber={orderToAdd.purchaseNumber}
        />
      }

      {itemToFlag &&
        <FlagErrorForm
          cleanupDataForDialogs={cleanupDataForDialogs}
          formRef={flagErrorFormRef}
          itemToFlag={itemToFlag}
        />
      }
    </>
  );
}
