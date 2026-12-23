import classNames from 'classnames';
import { type ReactNode, useEffect, useRef } from 'react';

import styles from './ConfirmDialog.module.scss';

interface Props {
  cancelLabel?: string;
  children: ReactNode; // The question or explanation
  confirmLabel: string;
  heading: string;
  // Styles the confirm button as destructive, for actions like deleting
  isDanger?: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

// A modal that asks the customer to confirm an action. The parent controls
// whether it's open: confirming or cancelling (including with Escape or a
// click outside) only calls the handlers, which should set isOpen to false.
export function ConfirmDialog({
  cancelLabel = 'Cancel',
  children,
  confirmLabel,
  heading,
  isDanger = false,
  isOpen,
  onCancel,
  onConfirm,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A <dialog> is only modal when opened with showModal(), so isOpen is synced
  // to it here instead of with the open attribute
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      aria-labelledby="confirm-dialog-heading"
      className={styles.dialog}
      onCancel={event => {
        // Escape would close the dialog on its own. Leave that to the parent.
        event.preventDefault();
        onCancel();
      }}
      // Clicks on the backdrop land on the dialog element itself
      onClick={event => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
      ref={dialogRef}
    >
      <div className={styles.content}>
        <h2
          className={styles.heading}
          id="confirm-dialog-heading"
        >
          {heading}
        </h2>

        <div className={styles.message}>{children}</div>

        <div className={styles.buttons}>
          <button
            className={styles.cancelButton}
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className={classNames(styles.confirmButton, { [styles.dangerButton]: isDanger })}
            onClick={onConfirm}
            type="button"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
