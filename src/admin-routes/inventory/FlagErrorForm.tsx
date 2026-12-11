import type { RefObject } from 'react';
import type { Purchase, SupplyOrder } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, runTransaction } from 'firebase/firestore';
import { useContext, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';

export interface ItemToFlag {
  itemIndex: number;
  productName: string;
  supplyOrderDocId: string;
}

type ErrorType = NonNullable<SupplyOrder['itemList'][number]['error']>['type'];

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  itemToFlag: ItemToFlag;
}

const errorTypeOptions: { label: string; value: ErrorType }[] = [
  { label: 'Incorrect price', value: 'incorrect-price' },
  { label: 'Incorrect product', value: 'incorrect-product' },
  { label: 'Incorrect quantity', value: 'incorrect-quantity' },
];

export function FlagErrorForm({
  cleanupDataForDialogs,
  formRef,
  itemToFlag,
}: Props) {
  const [errorType, setErrorType] = useState<'' | ErrorType>('');
  const [description, setDescription] = useState('');

  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  return (
    <form
      onSubmit={async event => {
        event.preventDefault();

        try {
          if (errorType === '' || description.trim() === '') {
            throw new Error('Please fill in all missing fields.');
          }

          const supplyOrderRef = doc(db, collections.supplyOrders, itemToFlag.supplyOrderDocId)
            .withConverter(getCollectionConverter<SupplyOrder>());

          // A supply order shares its docId with the purchase it came from
          const purchaseRef = doc(db, collections.purchases, itemToFlag.supplyOrderDocId)
            .withConverter(getCollectionConverter<Purchase>());

          // The item's error and the purchase's errorList are written together
          // so they can't fall out of sync
          await runTransaction(db, async transaction => {
            const [supplyOrderSnap, purchaseSnap] = await Promise.all([
              transaction.get(supplyOrderRef),
              transaction.get(purchaseRef),
            ]);

            if (!supplyOrderSnap.exists()) {
              throw new Error('Supply order no longer exists.');
            }

            if (!purchaseSnap.exists()) {
              throw new Error('The purchase for this supply order no longer exists.');
            }

            const supplyOrder = supplyOrderSnap.data();
            const item = supplyOrder.itemList[itemToFlag.itemIndex];

            if (item.isConfirmed) {
              throw new Error('The item has already been confirmed as correct.');
            }

            if (item.isAddedToInventory) {
              throw new Error('The item is already in the inventory.');
            }

            if (item.error) {
              throw new Error('The item already has a flagged error.');
            }

            const error = { description: description.trim(), type: errorType };

            transaction.update(supplyOrderRef, {
              itemList: supplyOrder.itemList.map((item, index) =>
                index === itemToFlag.itemIndex ? { ...item, error } : item,
              ),
            });

            transaction.update(purchaseRef, {
              errorList: [
                ...purchaseSnap.data().errorList,
                {
                  description: error.description,
                  errorType: error.type,
                  isResolved: false,
                  itemIndex: itemToFlag.itemIndex,
                  productId: item.productId,
                  productName: item.productName,
                  resolvedAt: null,
                },
              ],
            });
          });

          refreshPage();
          formRef.current.close();
          cleanupDataForDialogs?.();
        } catch (error) {
          setFormMessage({
            message: error instanceof Error ? error.message : 'Something went wrong.',
            type: 'error',
          });
        }
      }}
    >
      <dialog
        className={adminModals.modal}
        onCancel={() => cleanupDataForDialogs?.()}
        ref={formRef}
      >
        <div className={adminModals.content}>
          <div className={adminModals.heading}>
            Flag error: {itemToFlag.productName}
          </div>

          <hr />

          <div className={adminModals.inputsSection}>
            <label className={adminModals.input}>
              Error type
              <select
                onChange={event => setErrorType(event.target.value as ErrorType)}
                value={errorType}
              >
                <option disabled value="">Select</option>

                {errorTypeOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={adminModals.input}>
              Description
              <input
                onChange={event => setDescription(event.target.value)}
                type="text"
                value={description}
              />
            </label>
          </div>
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

          <button
            className={adminModals.deleteButton}
            type="submit"
          >
            Flag error
          </button>
        </div>
      </dialog>
    </form>
  );
}
