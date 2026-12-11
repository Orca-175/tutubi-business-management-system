import type { Purchase, PurchaseData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, updateDoc } from 'firebase/firestore';
import { Fragment, useContext, useState } from 'react';
import { BiCheck, BiChevronDown, BiChevronUp, BiSolidEdit, BiSolidTagX } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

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
import { EditPurchaseForm } from './EditPurchaseForm';
import { PurchasesForm } from './PurchasesForm';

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

  return (
    <>
      <PurchasesForm />

      <TabledPageContext value={tabledPageValue}>
        <TabledPage
          collectionString={collections.purchases}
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

function PurchasesTable({
  isDeleteMode,
  purchasesData,
}: PurchasesTableProps) {
  // docIds of the purchases whose item list is expanded
  const [expanded, setExpanded] = useState<string[]>([]);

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

  return (
    <>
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
              const isConfirmDisabled = purchase.confirmed || purchase.total === 0;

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
                      <button
                        className={classNames(
                          isConfirmDisabled
                            ? adminCommon.tableButtonOutlinedDisabled
                            : adminCommon.tableButtonOutlined,
                        )}
                        disabled={isConfirmDisabled}
                        onClick={async event => {
                          event.preventDefault();

                          try {
                            await updateDoc(
                              doc(db, collections.purchases, purchase.docId),
                              { confirmed: true },
                            );

                            refreshPage();
                          } catch (error) {
                            console.error('Failed to confirm purchase:', error);
                          }
                        }}
                      >
                        <BiCheck />
                      </button>
                    </td>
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
                            purchase.confirmed ?
                              adminCommon.tableButtonDisabled :
                              adminCommon.tableButtonNormal,
                          )}
                          disabled={purchase.confirmed}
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
                      <td colSpan={7}>
                        <div className={adminCommon.subtableContainer}>
                          <table>
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Quantity</th>
                                <th>Price cost</th>
                                <th>Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {purchase.itemList.map((item, index) => (
                                <tr key={`${item.productId}-${index}`}>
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

