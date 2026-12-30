import { useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import styles from './AddToInventoryDialog.module.scss';

interface Props {
  // The products that will be added as new batches
  items: { productName: string; quantity: number }[];
  // Should handle its own errors, since the dialog closes either way
  onAdd: () => Promise<void>;
  onClose: () => void;
  purchaseNumber: number;
}

// Asks for confirmation before a supply order or yield is added to the
// inventory, since it can't be undone. Render it only while it's open.
export function AddToInventoryDialog({ items, onAdd, onClose, purchaseNumber }: Props) {
  const [isAdding, setIsAdding] = useState(false);

  async function add() {
    setIsAdding(true);
    await onAdd();
    onClose();
  }

  return (
    <ConfirmDialog
      confirmLabel="Add to Inventory"
      heading="Add to Inventory"
      isBusy={isAdding}
      isOpen
      onCancel={onClose}
      onConfirm={add}
      theme="admin"
    >
      <div className={styles.message}>
        <div>
          These following products from purchase no. {purchaseNumber} will be added
          to the inventory:
        </div>

        <ul className={styles.items}>
          {items.map((item, index) => (
            <li key={index}>
              <span>{item.productName}:</span>
              <span>{item.quantity} kg</span>
            </li>
          ))}
        </ul>
      </div>
    </ConfirmDialog>
  );
}
