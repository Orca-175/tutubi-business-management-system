import { useEffect, useState } from 'react';
import { BiArrowToTop, BiSolidCart, BiSolidDownArrow, BiSolidUpArrow } from 'react-icons/bi';
import { QUANTITY_STEP_KG } from 'shared/helpers';

import styles from './ProductCard.module.scss';

type AddStatus = 'added' | 'failed' | 'idle';

interface Props {
  description: string;
  image: string;
  isAddToCartDisabled: boolean;
  onAddToCart: (quantity: number) => Promise<void>;
  orderable: number;
  price: number;
  productId: string;
  productName: string;
  reservable: number;
}

export function ProductCard({
  description,
  image,
  isAddToCartDisabled,
  onAddToCart,
  orderable,
  price,
  productId,
  productName,
  reservable,
}: Props){
  const [quantity, setQuantity] = useState('');
  const [addStatus, setAddStatus] = useState<AddStatus>('idle');

  // Reservable stock is part of orderable stock, but take the larger one in case
  const availableKg = Math.max(orderable, reservable);
  const isOutOfStock = availableKg <= 0;

  // Show "Added!" or the failure briefly, then go back to normal
  useEffect(() => {
    if (addStatus !== 'added' && addStatus !== 'failed') {
      return;
    }

    const timeoutId = setTimeout(() => setAddStatus('idle'), 2000);
    return () => clearTimeout(timeoutId);
  }, [addStatus]);

  // The input's min, max and step have already been checked by the browser
  function addToCart() {
    // Firestore applies the change locally right away and only waits for the
    // server to confirm it, so show "Added!" without waiting. A failure
    // replaces it.
    onAddToCart(Number(quantity)).catch(error => {
      console.error('Failed to add to the cart:', error);
      setAddStatus('failed');
    });

    setQuantity('');
    setAddStatus('added');
  }

  return (
    <div className={styles.productCard}>
      <img
        alt={productName}
        className={styles.productPicture}
        src={image}
      />

      <div className={styles.productInfo}>
        <div className={styles.name}>
          {productName}
        </div>
        <div className={styles.description}>
          {description}
        </div>
        <div className={styles.priceAndAvailable}>
          <div className={styles.availableQuantities}>
            <div>
              <div>
                Orderable:
              </div>
              {orderable} kg
            </div>
            <div>
              <div>
                Reservable:
              </div>
              {reservable} kg
            </div>
          </div>
          <div className={styles.price}>
            PHP {price}/kg
          </div>
        </div>

        {/* A form, so the browser checks the quantity against min, max and step */}
        <form
          onSubmit={event => {
            event.preventDefault();
            addToCart();
          }}
        >
          <div className={styles.actions}>
            <label>
              Quantity:
              <input
                disabled={isOutOfStock}
                max={availableKg}
                min={QUANTITY_STEP_KG}
                onChange={event => setQuantity(event.target.value)}
                placeholder="kg"
                required
                step={QUANTITY_STEP_KG}
                type="number"
                value={quantity}
              />
            </label>
            <button
              disabled={isOutOfStock || isAddToCartDisabled}
              type="submit"
            >
              <BiSolidCart />
              {getButtonText(isOutOfStock, addStatus)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function getButtonText(isOutOfStock: boolean, addStatus: AddStatus) {
  if (isOutOfStock) {
    return 'Out of Stock';
  }

  switch (addStatus) {
    case 'added':
      return 'Added!';
    case 'failed':
      return 'Couldn\'t Add';
    case 'idle':
      return 'Add to Cart';
  }
}

