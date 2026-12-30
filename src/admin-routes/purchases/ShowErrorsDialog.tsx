import type { RefObject } from 'react';
import type { Purchase, PurchaseData, SupplyOrder } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { useContext, useState } from 'react';
import { BiCheck } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  purchase: PurchaseData;
}

const errorTypeLabels: Record<string, string> = {
  'incorrect-price': 'Incorrect price',
  'incorrect-product': 'Incorrect product',
  'incorrect-quantity': 'Incorrect quantity',
};

export function ShowErrorsDialog({
  cleanupDataForDialogs,
  formRef,
  purchase,
}: Props) {
  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  // Marks the error as resolved on the purchase, and clears the error from
  // the supply order item so it can be confirmed. The item also gets the
  // purchase's quantity and price, since that's where staff correct them and
  // the supply order is what goes into the inventory. Everything is written in
  // one transaction so they can't fall out of sync.
  const resolveError = async (errorIndex: number) => {
    try {
      const purchaseRef = doc(db, collections.purchases, purchase.docId)
        .withConverter(getCollectionConverter<Purchase>());

      // A supply order shares its docId with the purchase it came from
      const supplyOrderRef = doc(db, collections.supplyOrders, purchase.docId)
        .withConverter(getCollectionConverter<SupplyOrder>());

      await runTransaction(db, async transaction => {
        const [purchaseSnap, supplyOrderSnap] = await Promise.all([
          transaction.get(purchaseRef),
          transaction.get(supplyOrderRef),
        ]);

        if (!purchaseSnap.exists()) {
          throw new Error('Purchase no longer exists.');
        }

        if (!supplyOrderSnap.exists()) {
          throw new Error('The supply order for this purchase no longer exists.');
        }

        const { errorList, itemList: purchaseItemList } = purchaseSnap.data();
        const error = errorList[errorIndex];

        if (!error) {
          throw new Error('The error no longer exists.');
        }

        if (error.isResolved) {
          throw new Error('The error has already been resolved.');
        }

        const { priceCost, quantity, total } = purchaseItemList[error.itemIndex];

        // The purchase's totals are 0 while any of its prices is missing
        if (!(quantity > 0) || !(priceCost > 0) || !(total > 0)) {
          throw new Error('Every item in the purchase needs a quantity and price first.');
        }

        // Firestore rejects undefined values, so the error field is left out
        // of the item instead of being set to undefined
        const itemList = supplyOrderSnap.data().itemList.map((item, index) => {
          if (index !== error.itemIndex) {
            return item;
          }

          const { error: _, ...itemWithoutError } = item;

          return { ...itemWithoutError, priceCost, quantity, total };
        });

        transaction.update(purchaseRef, {
          errorList: errorList.map((error, index) =>
            index === errorIndex ? { ...error, isResolved: true, resolvedAt: Timestamp.now() } : error,
          ),
        });

        transaction.update(supplyOrderRef, {
          itemList,
          total: Math.round(itemList.reduce((sum, item) => sum + item.total, 0) * 100) / 100,
        });
      });

      setFormMessage({ message: '', type: '' });
      refreshPage();
    } catch (error) {
      setFormMessage({
        message: error instanceof Error ? error.message : 'Something went wrong.',
        type: 'error',
      });
    }
  };

  return (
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

        <div>
          If the item's quantity or price needs correcting, edit the purchase before resolving its error.
        </div>

        <table className={adminCommon.tableAdmin}>
          <thead>
            <tr>
              <th>Product name</th>
              <th>Error type</th>
              <th>Description</th>
              <th className={adminCommon.tableButtonHeading}>Resolve error</th>
            </tr>
          </thead>

          <tbody>
            {purchase.errorList.map((error, index) => (
              <tr key={index}>
                <td>{error.productName}</td>
                <td>{errorTypeLabels[error.errorType] ?? error.errorType}</td>
                <td>{error.description}</td>
                <td className={adminCommon.tableButtonCell}>
                  {error.isResolved ? (
                    <>Resolved {error.resolvedAt?.toDate().toLocaleDateString()}</>
                  ) : (
                    <button
                      className={adminCommon.tableButtonOutlined}
                      onClick={event => {
                        event.preventDefault();

                        resolveError(index);
                      }}
                      type="button"
                    >
                      <BiCheck />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {formMessage.message !== '' &&
        <div
          className={classNames(
            adminModals.formMessage,
            formMessage.type === 'error' && adminModals.formMessageError,
          )}
        >
          {formMessage.message}
        </div>
      }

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
  );
}
