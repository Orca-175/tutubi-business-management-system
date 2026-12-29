import classNames from 'classnames';
import { type ReactNode, useEffect, useRef } from 'react';

import styles from './ConfirmDialog.module.scss';

interface Props {
  cancelLabel?: string;
  children: ReactNode; // The question or explanation
  // Leave out, with onConfirm, for a dialog that only informs
  confirmLabel?: string;
  heading: string;
  // While the confirmed action runs: the buttons are disabled and the dialog
  // can't be dismissed
  isBusy?: boolean;
  // Styles the confirm button as destructive, for actions like deleting
  isDanger?: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
  // Which side of the site it's shown on, for its colors
  theme?: 'admin' | 'client';
}

// A modal that asks the user to confirm an action. The parent controls
// whether it's open: confirming or cancelling (including with Escape or a
// click outside) only calls the handlers, which should set isOpen to false.
export function ConfirmDialog({
  cancelLabel = 'Cancel',
  children,
  confirmLabel,
  heading,
  isBusy = false,
  isDanger = false,
  isOpen,
  onCancel,
  onConfirm,
  theme = 'client',
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function cancel() {
    if (!isBusy) {
      onCancel();
    }
  }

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
      className={classNames(styles.dialog, { [styles.adminDialog]: theme === 'admin' })}
      onCancel={event => {
        // Escape would close the dialog on its own. Leave that to the parent.
        event.preventDefault();
        cancel();
      }}
      // Clicks on the backdrop land on the dialog element itself
      onClick={event => {
        if (event.target === event.currentTarget) {
          cancel();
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
            disabled={isBusy}
            onClick={cancel}
            type="button"
          >
            {cancelLabel}
          </button>
          {onConfirm && confirmLabel && (
            <button
              className={classNames(styles.confirmButton, {
                [styles.adminConfirmButton]: theme === 'admin',
                [styles.dangerButton]: isDanger,
              })}
              disabled={isBusy}
              onClick={onConfirm}
              type="button"
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
