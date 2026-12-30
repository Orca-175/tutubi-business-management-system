import type { RefObject } from 'react';
import type { PurchaseData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, updateDoc } from 'firebase/firestore';
import { useContext, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPageContext } from '../../context/TabledPageContext';
import { db } from '../../firebase/firebase';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './EditPurchaseForm.module.scss';

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  purchase: PurchaseData;
}

interface RowInput {
  priceCost: string;
  quantity: string;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

export function EditPurchaseForm({
  cleanupDataForDialogs,
  formRef,
  purchase,
}: Props) {
  // Inputs are kept as strings so decimals can be typed naturally
  const [rows, setRows] = useState<RowInput[]>(() =>
    purchase.itemList.map(item => ({
      priceCost: item.priceCost === 0 ? '' : String(item.priceCost),
      quantity: String(item.quantity),
    })),
  );

  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  // Line totals for display and for saving
  const lineTotals = rows.map(row =>
    roundMoney((Number(row.priceCost) || 0) * (Number(row.quantity) || 0)),
  );

  // The total stays 0 until every item has a price, since a total of 0 is
  // what marks a purchase as not ready to confirm
  const allPricesSet = rows.every(row => Number(row.priceCost) > 0);
  const total = allPricesSet ?
    roundMoney(lineTotals.reduce((sum, lineTotal) => sum + lineTotal, 0)) :
    0;

  // Once a purchase is confirmed, only items with an unresolved error can be
  // corrected. Resolving the error copies the correction to the supply order,
  // so a change to any other item would never reach it.
  const isItemLocked = (index: number) => purchase.isConfirmed &&
    !purchase.errorList.some(error => !error.isResolved && error.itemIndex === index);

  const updateRow = (index: number, changes: Partial<RowInput>) => {
    setRows(prev => prev.map((row, rowIndex) =>
      rowIndex === index ? { ...row, ...changes } : row,
    ));
  };

  return (
    <form
      onSubmit={async event => {
        event.preventDefault();

        try {
          const isInvalid = rows.some(row =>
            !(Number(row.quantity) > 0) ||
            (row.priceCost !== '' && !(Number(row.priceCost) >= 0)),
          );

          if (isInvalid) {
            throw new Error('Every item needs a quantity above 0 and a valid price.');
          }

          await updateDoc(
            doc(db, collections.purchases, purchase.docId),
            {
              itemList: purchase.itemList.map((item, index) => ({
                ...item,
                priceCost: Number(rows[index].priceCost) || 0,
                quantity: Number(rows[index].quantity),
                total: allPricesSet ? lineTotals[index] : 0,
              })),
              total,
            },
          );

          refreshPage();
          setFormMessage({
            message: 'Purchase edited successfully!',
            type: 'success',
          });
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
            Edit Purchase no. {purchase.purchaseNumber}
          </div>

          <hr />

          <div className={styles.topInfo}>
            <div className={styles.row}>
              <div>
                Supplier:
              </div>
              <div className={styles.infoContent}>
                {purchase.supplierName}
              </div>
            </div>

            <div className={styles.row}>
              <div>
                Batch number:
              </div>
              <div className={styles.infoContent}>
                {purchase.batchNumber}
              </div>
            </div>
          </div>

          <hr />

          <div className={styles.editItemsSection}>
            {purchase.itemList.map((item, index) => (
              <div
                className={styles.editItemRow}
                key={`${item.productId}-${index}`}
              >
                <h3>
                  {item.productName}:
                </h3>

                <div className={styles.editItemRowInputs}>
                  <label className={adminModals.input}>
                    Quantity
                    <input
                      disabled={isItemLocked(index)}
                      min="0"
                      onChange={event => updateRow(index, { quantity: event.target.value })}
                      placeholder="kg"
                      step="any"
                      type="number"
                      value={rows[index].quantity}
                    />
                  </label>

                  <label className={adminModals.input}>
                    Bought at
                    <input
                      disabled={isItemLocked(index)}
                      min="0"
                      onChange={event => updateRow(index, { priceCost: event.target.value })}
                      placeholder="PHP per kg"
                      step="any"
                      type="number"
                      value={rows[index].priceCost}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <hr />

          <div className={styles.purchaseTotal}>
            <div>Purchase total:</div>
            <div>PHP {total}</div>
          </div>
        </div>

        {formMessage.message !== '' &&
          <div
            className={classNames(
              adminModals.formMessage,
              formMessage.type === 'success' && adminModals.formMessageSuccess,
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
            className={adminModals.confirmButton}
            type="submit"
          >
            Save
          </button>
        </div>
      </dialog>
    </form>
  );
}
