import type { Purchase, PurchaseData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, updateDoc } from 'firebase/firestore';
import { Fragment, useContext, useState } from 'react';
import { BiCheck, BiCheckDouble, BiChevronDown, BiChevronUp, BiError, BiSolidEdit, BiSolidTagX } from 'react-icons/bi';
import { isItemRemoved } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';
import type { FormMessage } from '../../interfaces/FormMessage';

import { DeleteDataDialog } from '../../components/DeleteDialog/DeleteDataDialog';
import { TableCardButtons } from '../../components/TableCardButtons';
import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import { useMutableTableData } from '../../hooks/useMutableTableData';
import { useTableCardButtons } from '../../hooks/useTableCardButtons';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { EditPurchaseForm } from './EditPurchaseForm';
import { PurchasesForm } from './PurchasesForm';
import { ShowErrorsDialog } from './ShowErrorsDialog';

interface PurchasesTableProps {
  isDeleteMode: boolean;
  purchasesData: PurchaseData[];
}

export function MakePurchase() {
  const [purchasesData, setPurchasesData] = useState<PurchaseData[]>([]);

  const tabledPageValue = useTabledPage(
    collections.purchases,
    getCollectionConverter<Purchase>(),
    'purchaseNumber',
    setPurchasesData,
    20,
    'desc',
  );

  const {isDeleteMode, isMoreExpanded, setIsDeleteMode, setIsMoreExpanded} = useTableCardButtons();

  const filterConfig: FilterConfig = {
    normal: [
      {
        field: 'supplierName',
        label: 'Supplier',
        type: 'select',
      },
    ],
  };

  return (
    <>
      <PurchasesForm />

      <TabledPageContext value={tabledPageValue}>
        <TabledPage
          collectionString={collections.purchases}
          filterConfig={filterConfig}
          setData={setPurchasesData}
        >
          <>
            <TableCardButtons
              isDeleteMode={isDeleteMode}
              isMoreExpanded={isMoreExpanded}
              setIsDeleteMode={setIsDeleteMode}
                  setIsMoreExpanded={setIsMoreExpanded}
            />

            <div className={adminCommon.tableContainer}>
              <PurchasesTable
                isDeleteMode={isDeleteMode}
                purchasesData={purchasesData}
              />
            </div>
          </>
        </TabledPage>
      </TabledPageContext>
    </>
  );
}

// The purchase's items don't have their own error, so it's looked up in the
// errorList, where the item's last error is the current one
function isPurchaseItemRemoved(purchase: PurchaseData, itemIndex: number) {
  return isItemRemoved({ error: purchase.errorList.findLast(error => error.itemIndex === itemIndex) });
}

function PurchasesTable({
  isDeleteMode,
  purchasesData,
}: PurchasesTableProps) {
  // docIds of the purchases whose item list is expanded
  const [expanded, setExpanded] = useState<string[]>([]);

  // Error from the last table action, shown above the table
  const [actionMessage, setActionMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  const {
    cleanupDataForDialogs,
    dataToDelete,
    deleteDataFormRef,
    editDataFormRef,
    originalData,
    setDataToDelete,
    setOriginalData,
  } = useMutableTableData<PurchaseData>();

  // The show errors dialog opens when errorsPurchase is set
  const {
    cleanupDataForDialogs: cleanupErrorsDialog,
    editDataFormRef: showErrorsDialogRef,
    originalData: errorsPurchase,
    setOriginalData: setErrorsPurchase,
  } = useMutableTableData<PurchaseData>();

  // The dialog reads the purchase from the current page data, so it shows
  // the latest errorList after an error is resolved and the page refreshes
  const errorsPurchaseData = errorsPurchase &&
    purchasesData.find(purchase => purchase.docId === errorsPurchase.docId);

  const hasUnresolvedErrors = (purchase: PurchaseData) =>
    purchase.errorList.some(error => !error.resolution);

  // The show errors column only appears when a purchase on this page has errors.
  // Resolved ones are included, since their resolution can still be changed.
  const showErrorsColumn = purchasesData.some(purchase => purchase.errorList.length > 0);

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

      {purchasesData.length === 0 ? (
        <div className={adminCommon.dataNotFoundMessage}>
          Data not found.
        </div>
      ) : (
        <table className={adminCommon.tableAdmin}>
          <thead>
            <tr>
              <th>Purchase no.</th>
              <th>Supplier</th>
              <th>Batch number</th>
              <th className={adminCommon.tableButtonHeading}>Item list</th>
              <th>Total</th>
              <th className={adminCommon.tableButtonHeading}>Confirm</th>
              {showErrorsColumn &&
                <th className={adminCommon.tableButtonHeading}>Show errors</th>
              }
              {isDeleteMode ? (
                <th className={adminCommon.tableButtonHeading}>Delete</th>
              ) : (
                <th className={adminCommon.tableButtonHeading}>Edit</th>
              )}
            </tr>
          </thead>

          <tbody>
            {purchasesData.map(purchase => {
              const isExpanded = expanded.includes(purchase.docId);

              // A total of 0 means prices haven't been set yet
              const isConfirmDisabled = purchase.isConfirmed || purchase.total === 0;

              // Confirmed purchases are locked. After that, they're only
              // changed by resolving errors.
              const isEditDisabled = purchase.isConfirmed;

              return (
                <Fragment key={purchase.docId}>
                  <tr>
                    <td>{purchase.purchaseNumber}</td>
                    <td>{purchase.supplierName}</td>
                    <td>{purchase.batchNumber}</td>
                    <td className={adminCommon.tableButtonCell}>
                      <button
                        className={adminCommon.tableButtonNormal}
                        onClick={event => {
                          event.preventDefault();

                          setExpanded(prev => isExpanded ? (
                            prev.filter(id => id !== purchase.docId)
                          ) : (
                            [...prev, purchase.docId]
                          ));
                        }}
                      >
                        {isExpanded ? <BiChevronUp /> : <BiChevronDown />}
                      </button>
                    </td>
                    <td>PHP {purchase.total}</td>
                    <td className={adminCommon.tableButtonCell}>
                      {purchase.isConfirmed ? (
                        // Done actions are shown as a status, not a button
                        <span className={adminCommon.tableStatusDone}>
                          <BiCheckDouble />
                        </span>
                      ) : (
                        <button
                          className={classNames(
                            isConfirmDisabled ?
                              adminCommon.tableButtonOutlinedDisabled :
                              adminCommon.tableButtonOutlined,
                          )}
                          disabled={isConfirmDisabled}
                          onClick={async event => {
                            event.preventDefault();

                            try {
                              await updateDoc(
                                doc(db, collections.purchases, purchase.docId),
                                { isConfirmed: true },
                              );

                              setActionMessage({ message: '', type: '' });
                              refreshPage();
                            } catch (error) {
                              setActionMessage({
                                message: `Couldn't confirm purchase no. ${purchase.purchaseNumber}: ${
                                  error instanceof Error ? error.message : 'Something went wrong.'
                                }`,
                                type: 'error',
                              });
                            }
                          }}
                        >
                          <BiCheck />
                        </button>
                      )}
                    </td>
                    {showErrorsColumn &&
                      <td className={adminCommon.tableButtonCell}>
                        {purchase.errorList.length > 0 &&
                          <button
                            aria-label={`Show the errors of purchase no. ${purchase.purchaseNumber}`}
                            className={hasUnresolvedErrors(purchase) ?
                              adminCommon.tableButtonOutlinedDanger :
                              adminCommon.tableButtonOutlined
                            }
                            onClick={event => {
                              event.preventDefault();

                              setErrorsPurchase(purchase);
                            }}
                          >
                            <BiError />
                          </button>
                        }
                      </td>
                    }
                    {isDeleteMode ? (
                      <td className={adminCommon.tableButtonCell}>
                        <button
                          className={adminCommon.tableButtonDelete}
                          onClick={event => {
                            event.preventDefault();

                            setDataToDelete(purchase);
                          }}
                        >
                          <BiSolidTagX />
                        </button>
                      </td>
                    ) : (
                      <td className={adminCommon.tableButtonCell}>
                        <button
                          className={classNames(
                            isEditDisabled ?
                              adminCommon.tableButtonDisabled :
                              adminCommon.tableButtonNormal,
                          )}
                          disabled={isEditDisabled}
                          onClick={event => {
                            event.preventDefault();

                            setOriginalData(purchase);
                          }}
                        >
                          <BiSolidEdit />
                        </button>
                      </td>
                    )}
                  </tr>

                  {/* Subtable (item list) */}
                  {isExpanded &&
                    <tr>
                      <td colSpan={showErrorsColumn ? 8 : 7}>
                        <div className={adminCommon.subtableContainer}>
                          <table>
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Quantity</th>
                                <th>Bought at</th>
                                <th>Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {purchase.itemList.map((item, index) => (
                                <tr
                                  className={classNames(isPurchaseItemRemoved(purchase, index) && adminCommon.removedRow)}
                                  key={`${item.productId}-${index}`}
                                >
                                  <td>{item.productName}</td>
                                  <td>{item.quantity} kg</td>
                                  <td>PHP {item.priceCost}</td>
                                  <td>PHP {item.total}</td>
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
      )}

      {originalData &&
        <EditPurchaseForm
          cleanupDataForDialogs={cleanupDataForDialogs}
          formRef={editDataFormRef}
          purchase={originalData}
        />
      }

      {errorsPurchaseData &&
        <ShowErrorsDialog
          cleanupDataForDialogs={cleanupErrorsDialog}
          formRef={showErrorsDialogRef}
          purchase={errorsPurchaseData}
        />
      }

      {dataToDelete &&
        <DeleteDataDialog
          cleanupDataForDialogs={cleanupDataForDialogs}
          collectionString={collections.purchases}
          docId={dataToDelete.docId}
          formRef={deleteDataFormRef}
          identifier={`Purchase no. ${dataToDelete.purchaseNumber}`}
        />
      }
    </>
  );
}
