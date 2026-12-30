import type { InventoryEntryData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import {
  BatchChangedError,
  changeBatchStatus,
  getCommittedKg,
  getNextBatchStatuses,
  type StaffBatchStatus,
} from '../../firebase/mutations/changeBatchStatus';
import { useActiveOrders } from '../../hooks/useActiveOrders';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatPeso } from '../../utils/helpers/formatting';
import styles from './BatchStatusDialog.module.scss';

interface Props {
  batch: InventoryEntryData;
  onClose: () => void;
  onSaved: () => void;
}

// Dialog for changing a batch's status. Render it only while it's open, so
// each use starts with nothing chosen.
export function BatchStatusDialog({ batch, onClose, onSaved }: Props) {
  const [status, setStatus] = useState<null | StaffBatchStatus>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const heading = `${batch.productName} | ${batch.batchNumber}`;

  if (getCommittedKg(batch) > 0) {
    return (
      <ConfirmDialog
        cancelLabel="Close"
        heading={heading}
        isOpen
        onCancel={onClose}
        theme="admin"
      >
        <CommittedBatchMessage batch={batch} />
      </ConfirmDialog>
    );
  }

  async function save() {
    if (!status) {
      setErrorMessage('Choose a status.');
      return;
    }

    setErrorMessage('');
    setIsSaving(true);

    try {
      await changeBatchStatus(batch, status);
    } catch (error) {
      if (!(error instanceof BatchChangedError)) {
        console.error('Failed to change the batch\'s status:', error);
      }

      setErrorMessage(error instanceof BatchChangedError
        ? error.message
        : 'Couldn\'t change the status. Please try again.');
      setIsSaving(false);
      return;
    }

    onSaved();
    onClose();
  }

  return (
    <ConfirmDialog
      confirmLabel="Edit Status"
      heading="Edit Status"
      isBusy={isSaving}
      isOpen
      onCancel={onClose}
      onConfirm={save}
      theme="admin"
    >
      <div className={styles.message}>
        <div className={styles.batchInfo}>
          <div>{batch.batchNumber}</div>
          <div>{batch.productName}</div>
        </div>

        <div className={styles.currentStatusLine}>
          <span>
            Current status:
          </span>
          <span>
            {batch.status}
          </span>
        </div>

        <fieldset
          aria-label="New status"
          className={styles.statuses}
          disabled={isSaving}
        >
          {getNextBatchStatuses(batch).map(nextStatus => (
            <label key={nextStatus}>
              <input
                checked={status === nextStatus}
                name="batch-status"
                onChange={() => {
                  setStatus(nextStatus);
                  setErrorMessage('');
                }}
                type="radio"
              />
              {nextStatus}
            </label>
          ))}
        </fieldset>

        {status && (
          <div className={styles.selectedBatchMessage}>
            {status === 'Active'
              ? `The ${batch.currentQuantity} kg in this batch will be sellable again.`
              : `The ${batch.currentQuantity} kg left in this batch will be counted as lost and cannot be sold.`}
          </div>
        )}

        {errorMessage && (
          <div
            className={classNames(adminModals.formMessage, adminModals.formMessageError)}
            role="alert"
          >
            {errorMessage}
          </div>
        )}
      </div>
    </ConfirmDialog>
  );
}

// Explains why the status can't be changed yet, and which orders to deal with
function CommittedBatchMessage({ batch }: { batch: InventoryEntryData; }) {
  const { orders } = useActiveOrders();

  const orderNumbers = orders
    .filter(order => order.itemList.some(item => item.inventoryEntryId === batch.docId))
    .map(order => order.orderNumber);

  return (
    <>
      {getCommittedKg(batch)} kg of this batch is set aside for orders, so its status can't be changed
      yet. Finish or cancel those orders first.

      {orderNumbers.length > 0 && <p>Order no. {orderNumbers.join(', ')}</p>}
    </>
  );
}
