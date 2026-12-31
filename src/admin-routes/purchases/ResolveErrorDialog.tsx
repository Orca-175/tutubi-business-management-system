import type { PurchaseData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import {
  type ErrorResolutionType,
  getAvailableResolutions,
  resolveItemError,
} from '../../firebase/mutations/supplyOrderErrors';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { describeError } from '../../utils/helpers/supplyOrderErrors';
import styles from './ResolveErrorDialog.module.scss';

interface Props {
  errorIndex: number;
  onClose: () => void;
  onSaved: () => void;
  purchase: PurchaseData;
}

const explanations: Record<ErrorResolutionType, string> = {
  'Keep as received': 'The item is changed to the quantity and price below, and can be confirmed.',
  'Removed from order': 'The item isn\'t paid for. The staff are told to return anything they received.',
  'Wait for delivery': 'The item stays as ordered, and is confirmed once the rest or a replacement arrives.',
};

// Dialog for recording what was agreed with the supplier about an error.
// Render it only while it's open.
export function ResolveErrorDialog({ errorIndex, onClose, onSaved, purchase }: Props) {
  const error = purchase.errorList[errorIndex];

  // Start from what was already agreed if there is anything, so editing only
  // the note doesn't change it
  const initialDetails = error.resolution?.type === 'Keep as received' ?
    purchase.itemList[error.itemIndex] :
    error.received;

  const [type, setType] = useState<ErrorResolutionType | null>(error.resolution?.type ?? null);
  const [note, setNote] = useState(error.resolution?.note ?? '');

  // Inputs are kept as strings so decimals can be typed naturally
  const [priceCost, setPriceCost] = useState(String(initialDetails.priceCost));
  const [quantity, setQuantity] = useState(String(initialDetails.quantity));

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function save() {
    if (!type) {
      setErrorMessage('Please choose a resolution.');
      return;
    }

    setIsSaving(true);

    try {
      await resolveItemError(purchase.docId, errorIndex, {
        note: note.trim(),
        priceCost: Number(priceCost),
        quantity: Number(quantity),
        type,
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Something went wrong.');
      setIsSaving(false);
      return;
    }

    onSaved();
    onClose();
  }

  return (
    <ConfirmDialog
      confirmLabel="Save"
      heading={'Resolve error'}
      isBusy={isSaving}
      isOpen
      onCancel={onClose}
      onConfirm={save}
      theme="admin"
    >
      <div className={styles.content}>
        <div>
          <div className={styles.errorType}>
            {error.type}
          </div>
          <div className={styles.productName}>
            {error.ordered.productName}
          </div>
        </div>

        <div>{describeError(error)}</div>

        <hr />

        <div>
          <div className={styles.radiosLabel}>
            Set instruction for staff
          </div>

          <fieldset
            aria-label="Resolution"
            className={styles.resolutions}
            disabled={isSaving}
          >
            {getAvailableResolutions(error).map(resolution => (
              <label key={resolution}>
                <input
                  checked={type === resolution}
                  name="resolution"
                  onChange={() => {
                    setType(resolution);
                    setErrorMessage('');
                  }}
                  type="radio"
                />
                {resolution}
              </label>
            ))}
          </fieldset>
        </div>

        {type && <div>{explanations[type]}</div>}

        {type === 'Keep as received' &&
          <div className={adminModals.inputsSection}>
            <label className={adminModals.input}>
              Quantity to keep
              <input
                className={styles.resolveErrorInput}
                disabled={isSaving}
                min="0"
                onChange={event => setQuantity(event.target.value)}
                placeholder="kg"
                step="any"
                type="number"
                value={quantity}
              />
            </label>

            <label className={adminModals.input}>
              Price to pay
              <input
                className={styles.resolveErrorInput}
                disabled={isSaving}
                min="0"
                onChange={event => setPriceCost(event.target.value)}
                placeholder="PHP per kg"
                step="any"
                type="number"
                value={priceCost}
              />
            </label>
          </div>
        }

        <label className={classNames(adminModals.input, styles.note)}>
          Note (optional)
          <input
            disabled={isSaving}
            onChange={event => setNote(event.target.value)}
            type="text"
            value={note}
          />
        </label>

        {errorMessage &&
          <div
            className={classNames(adminModals.formMessage, adminModals.formMessageError)}
            role="alert"
          >
            {errorMessage}
          </div>
        }
      </div>
    </ConfirmDialog>
  );
}
