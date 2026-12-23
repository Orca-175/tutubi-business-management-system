import { useState } from 'react';
import { BiMinus } from 'react-icons/bi';
import { isValidQuantityKg, QUANTITY_STEP_KG } from 'shared/helpers';

import styles from './CartItem.module.scss';

interface Props {
  image: string; // Empty when there's no picture
  // When the product no longer exists, so only removing it is allowed
  isUnavailable: boolean;
  message: string; // What's wrong with the item, if anything
  name: string;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  price: null | number; // Per kg. Null when the product no longer exists.
  quantity: number; // kg
}

export function CartItem({
  image,
  isUnavailable,
  message,
  name,
  onQuantityChange,
  onRemove,
  price,
  quantity,
}: Props) {
  // What the customer is typing, until they leave the input. Null shows the
  // saved quantity, so changes made elsewhere still show up.
  const [editingQuantity, setEditingQuantity] = useState<null | string>(null);

  // Saves the typed quantity, or goes back to the saved one if it isn't valid
  function commitQuantity() {
    if (editingQuantity === null) {
      return;
    }

    const newQuantity = Number(editingQuantity);
    setEditingQuantity(null);

    if (editingQuantity.trim() !== '' && isValidQuantityKg(newQuantity) && newQuantity !== quantity) {
      onQuantityChange(newQuantity);
    }
  }

  return (
    <div className={styles.itemCard}>
      {image
        ? (
          <img
            alt={name}
            className={styles.productImage}
            src={image}
          />
        )
        : <div className={styles.productImage} />}

      <div className={styles.itemInfo}>
        <div className={styles.topRow}>
          <h3 className={styles.productName}>{name}</h3>
          <button
            aria-label={`Remove ${name}`}
            className={styles.removeButton}
            onClick={onRemove}
            title="Remove"
            type="button"
          >
            <BiMinus />
          </button>
        </div>

        <div
          className={styles.itemMessage}
          role={message ? 'alert' : undefined}
        >
          {message}
        </div>

        <div className={styles.bottomRow}>
          <label className={styles.quantity}>
            Quantity:
            <input
              disabled={isUnavailable}
              min={QUANTITY_STEP_KG}
              onBlur={commitQuantity}
              onChange={event => setEditingQuantity(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                } else if (event.key === 'Escape') {
                  setEditingQuantity(null);
                }
              }}
              placeholder="kg"
              step={QUANTITY_STEP_KG}
              type="number"
              value={editingQuantity ?? (isValidQuantityKg(quantity) ? quantity : '')}
            />
          </label>

          {price !== null && (
            <div className={styles.price}>
              PHP {price}/kg
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
