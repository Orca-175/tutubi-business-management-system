import type { InventoryEntry, Product, SupplyOrder, YieldEntry, YieldEntryData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { collection, doc, runTransaction, Timestamp } from 'firebase/firestore';
import { Fragment, useContext, useState } from 'react';
import { BiChevronDown, BiChevronUp, BiSolidCylinder, BiSolidEdit } from 'react-icons/bi';
import { getExpiresAtMillis } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';
import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import { useMutableTableData } from '../../hooks/useMutableTableData';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatBusinessDate, formatPeso } from '../../utils/helpers/formatting';
import { AddToInventoryDialog } from './AddToInventoryDialog';
import { EditYieldForm } from './EditYieldForm';

interface YieldProps {
  // docId of the yield entry to start at and highlight, or '' for none
  tabCursor: string;
}

interface YieldTableProps {
  tabCursor: string;
  yieldEntriesData: YieldEntryData[];
}

export function Yield({ tabCursor }: YieldProps) {
  const [yieldEntriesData, setYieldEntriesData] = useState<YieldEntryData[]>([]);

  const tabledPageValue = useTabledPage(
    collections.yield,
    getCollectionConverter<YieldEntry>(),
    'purchaseNumber',
    setYieldEntriesData,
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
        field: 'createdAt',
        label: 'Created at',
        type: 'date',
      },
    ],
  };

  return (
    <TabledPageContext value={tabledPageValue}>
      <TabledPage
        collectionString={collections.yield}
        filterConfig={filterConfig}
        setData={setYieldEntriesData}
        startAtDocId={tabCursor}
      >
        <div className={adminCommon.tableContainer}>
          <YieldTable
            tabCursor={tabCursor}
            yieldEntriesData={yieldEntriesData}
          />
        </div>
      </TabledPage>
    </TabledPageContext>
  );
}

function YieldTable({ tabCursor, yieldEntriesData }: YieldTableProps) {
  // docIds of the yield entries whose yield list is expanded
  const [expanded, setExpanded] = useState<string[]>([]);

  const {
    cleanupDataForDialogs,
    editDataFormRef,
    originalData,
    setOriginalData,
  } = useMutableTableData<YieldEntryData>();

  // Error from the last table action, shown above the table
  const [actionMessage, setActionMessage] = useState<FormMessage>({ message: '', type: '' });

  const [yieldToAdd, setYieldToAdd] = useState<null | YieldEntryData>(null);

  const { refreshPage } = useContext(TabledPageContext);

  // Creates an inventory entry for each yielded product, with the priceCost
  // calculated when the yield was saved. In the same transaction, the yield
  // entry is marked as added so it can't be added twice, and its supply order
  // is marked as butchered.
  const addYieldToInventory = async (yieldEntryDocId: string, purchaseNumber: number) => {
    try {
      const yieldEntryRef = doc(db, collections.yield, yieldEntryDocId)
        .withConverter(getCollectionConverter<YieldEntry>());

      // A yield entry shares its docId with its supply order
      const supplyOrderRef = doc(db, collections.supplyOrders, yieldEntryDocId)
        .withConverter(getCollectionConverter<SupplyOrder>());

      await runTransaction(db, async transaction => {
        const [yieldEntrySnap, supplyOrderSnap] = await Promise.all([
          transaction.get(yieldEntryRef),
          transaction.get(supplyOrderRef),
        ]);

        if (!yieldEntrySnap.exists()) {
          throw new Error('Yield entry no longer exists.');
        }

        if (!supplyOrderSnap.exists()) {
          throw new Error('The supply order of this yield entry no longer exists.');
        }

        const yieldEntry = yieldEntrySnap.data();

        // Recheck against the latest data, since the table may be stale
        if (yieldEntry.isAddedToInventory) {
          throw new Error('The yielded products are already in the inventory.');
        }

        if (yieldEntry.yieldList.length === 0) {
          throw new Error('The yielded products need to be entered first.');
        }

        // Transactions require every read to happen before any write
        const productSnaps = await Promise.all(yieldEntry.yieldList.map(item =>
          transaction.get(
            doc(db, collections.products, item.productId)
              .withConverter(getCollectionConverter<Product>()),
          ),
        ));

        const createdAt = Timestamp.now();

        for (const [index, item] of yieldEntry.yieldList.entries()) {
          const productSnap = productSnaps[index];

          if (!productSnap.exists()) {
            throw new Error(`${item.productName} no longer exists as a product.`);
          }

          // The product may have been renamed since, so its current name is used
          const { name, shelfLife } = productSnap.data();

          // Shelf life counts from the day the stock is added to the inventory
          const expiresAt = Timestamp.fromMillis(getExpiresAtMillis(createdAt.toMillis(), shelfLife));

          const inventoryEntry: InventoryEntry = {
            batchNumber: yieldEntry.batchNumber,
            createdAt,
            currentQuantity: item.quantity,
            expiresAt,
            outgoingQuantity: 0,
            priceCost: item.priceCost,
            productId: item.productId,
            productName: name,
            reservedQuantity: 0,
            shelfLife,
            status: 'Active',
            supplierId: yieldEntry.supplierId,
            supplierName: yieldEntry.supplierName,
          };

          transaction.set(
            doc(collection(db, collections.inventory))
              .withConverter(getCollectionConverter<InventoryEntry>()),
            inventoryEntry,
          );
        }

        transaction.update(yieldEntryRef, { isAddedToInventory: true });
        transaction.update(supplyOrderRef, { isYielded: true });
      });

      setActionMessage({ message: '', type: '' });
      refreshPage();
    } catch (error) {
      setActionMessage({
        message: `Couldn't add the yield of purchase no. ${purchaseNumber} to the inventory: ${
          error instanceof Error ? error.message : 'Something went wrong.'
        }`,
        type: 'error',
      });
    }
  };

  if (yieldEntriesData.length === 0) {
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
          <th>Created at</th>
          <th>Supplier</th>
          <th>Batch number</th>
          <th>Input</th>
          <th>Input total</th>
          <th>Waste</th>
          <th>Yield%</th>
          <th className={adminCommon.tableButtonHeading}>Yield list</th>
          <th className={adminCommon.tableButtonHeading}>Add to inventory</th>
          <th className={adminCommon.tableButtonHeading}>Edit</th>
        </tr>
      </thead>

      <tbody>
        {yieldEntriesData.map(yieldEntry => {
          // Empty until the yielded products have been entered
          const isYieldListEmpty = yieldEntry.yieldList.length === 0;

          const isExpanded = !isYieldListEmpty && expanded.includes(yieldEntry.docId);

          // Products can be added once they've been entered, and only once
          const isAddDisabled = yieldEntry.isAddedToInventory || isYieldListEmpty;

          return (
            <Fragment key={yieldEntry.docId}>
              <tr className={classNames(yieldEntry.docId === tabCursor && adminCommon.highlightRow)}>
                <td>{yieldEntry.purchaseNumber}</td>
                <td>{formatBusinessDate(yieldEntry.createdAt.toMillis())}</td>
                <td>{yieldEntry.supplierName}</td>
                <td>{yieldEntry.batchNumber}</td>
                <td>{yieldEntry.inputQuantity} kg</td>
                <td>{formatPeso(yieldEntry.inputTotal)}</td>
                <td>{yieldEntry.wasteQuantity} kg</td>
                <td>{yieldEntry.yieldPercentage}%</td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={classNames(
                      isYieldListEmpty ?
                        adminCommon.tableButtonDisabled :
                        adminCommon.tableButtonNormal,
                    )}
                    disabled={isYieldListEmpty}
                    onClick={event => {
                      event.preventDefault();

                      setExpanded(prev => isExpanded ? (
                        prev.filter(id => id !== yieldEntry.docId)
                      ) : (
                        [...prev, yieldEntry.docId]
                      ));
                    }}
                  >
                    {isExpanded ? <BiChevronUp /> : <BiChevronDown />}
                  </button>
                </td>
                <td className={adminCommon.tableButtonCell}>
                  {yieldEntry.isAddedToInventory ? (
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

                        setYieldToAdd(yieldEntry);
                      }}
                    >
                      <BiSolidCylinder />
                    </button>
                  )}
                </td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={classNames(
                      yieldEntry.isAddedToInventory ?
                        adminCommon.tableButtonDisabled :
                        adminCommon.tableButtonNormal,
                    )}
                    disabled={yieldEntry.isAddedToInventory}
                    onClick={event => {
                      event.preventDefault();

                      setOriginalData(yieldEntry);
                    }}
                  >
                    <BiSolidEdit />
                  </button>
                </td>
              </tr>

              {/* Subtable (yield list) */}
              {isExpanded &&
                <tr>
                  <td colSpan={11}>
                    <div className={adminCommon.subtableContainer}>
                      <table>
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Quantity</th>
                            <th>Bought at</th>
                            <th>Selling price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {yieldEntry.yieldList.map((item, index) => (
                            <tr key={`${item.productId}-${index}`}>
                              <td>{item.productName}</td>
                              <td>{item.quantity} kg</td>
                              <td>{formatPeso(item.priceCost)}/kg</td>
                              <td>{formatPeso(item.sellingPrice)}/kg</td>
                            </tr>
                          ))}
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

      {yieldToAdd &&
        <AddToInventoryDialog
          items={yieldToAdd.yieldList}
          onAdd={() => addYieldToInventory(yieldToAdd.docId, yieldToAdd.purchaseNumber)}
          onClose={() => setYieldToAdd(null)}
          purchaseNumber={yieldToAdd.purchaseNumber}
        />
      }

      {originalData &&
        <EditYieldForm
          cleanupDataForDialogs={cleanupDataForDialogs}
          formRef={editDataFormRef}
          yieldEntry={originalData}
        />
      }
    </>
  );
}
