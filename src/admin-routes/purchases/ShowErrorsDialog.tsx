import type { RefObject } from 'react';
import type { PurchaseData, SupplyOrder } from 'shared/interfaces/firestore-collections';

import { doc, getDoc } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { BiSolidEdit } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import { canResolveError } from '../../firebase/mutations/supplyOrderErrors';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { describeError } from '../../utils/helpers/supplyOrderErrors';
import { ResolveErrorDialog } from './ResolveErrorDialog';
import styles from './ShowErrorsDialog.module.scss';

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  purchase: PurchaseData;
}

export function ShowErrorsDialog({
  cleanupDataForDialogs,
  formRef,
  purchase,
}: Props) {
  // Needed to know which errors can still be resolved or changed
  const [supplyOrder, setSupplyOrder] = useState<SupplyOrder>();

  const [errorIndexToResolve, setErrorIndexToResolve] = useState<null | number>(null);

  const { refreshPage } = useContext(TabledPageContext);

  useEffect(() => {
    async function getSupplyOrder() {
      // A supply order shares its docId with the purchase it came from
      const supplyOrderSnap = await getDoc(
        doc(db, collections.supplyOrders, purchase.docId)
          .withConverter(getCollectionConverter<SupplyOrder>()),
      );

      setSupplyOrder(supplyOrderSnap.data());
    }

    getSupplyOrder();
  }, [purchase]);

  return (
    <>
      <dialog
        className={adminModals.modal}
        onCancel={() => cleanupDataForDialogs?.()}
        ref={formRef}
      >
        <div className={adminModals.content}>
          <div className={adminModals.heading}>
            Errors of purchase no. {purchase.purchaseNumber}
          </div>

          <hr />

            <div className={adminCommon.tableContainer}>
              <table className={adminCommon.tableAdmin}>
                <thead>
                  <tr>
                    <th>Product name</th>
                    <th>Error type</th>
                    <th>Details</th>
                    <th>Resolution</th>
                    <th className={adminCommon.tableButtonHeading}>Resolve</th>
                  </tr>
                </thead>

                <tbody>
                  {purchase.errorList.map((error, index) => {
                    const isResolveDisabled = !supplyOrder || !canResolveError(purchase, supplyOrder, index);

                    return (
                      <tr key={index}>
                        <td>{error.ordered.productName}</td>
                        <td>{error.type}</td>
                        <td>{describeError(error)}</td>
                        <td>
                          <div>{error.resolution?.type ?? 'Not resolved yet'}</div>
                          <div className={styles.resolutionNote}>{error.resolution?.note}</div>
                        </td>
                        <td className={adminCommon.tableButtonCell}>
                          <button
                            aria-label={`Resolve the error of ${error.ordered.productName}`}
                            className={isResolveDisabled ?
                              adminCommon.tableButtonOutlinedDisabled :
                              adminCommon.tableButtonOutlined
                            }
                            disabled={isResolveDisabled}
                            onClick={() => setErrorIndexToResolve(index)}
                            type="button"
                          >
                            <BiSolidEdit />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
            </table>
          </div>
        </div>

        <div className={adminModals.buttons}>
          <button
            className={adminModals.closeButton}
            onClick={event => {
              event.preventDefault();

              formRef.current.close();
              cleanupDataForDialogs?.();
            }}
            type="button"
          >
            Close
          </button>
        </div>
      </dialog>

      {errorIndexToResolve !== null &&
        <ResolveErrorDialog
          errorIndex={errorIndexToResolve}
          onClose={() => setErrorIndexToResolve(null)}
          onSaved={refreshPage}
          purchase={purchase}
        />
      }
    </>
  );
}
