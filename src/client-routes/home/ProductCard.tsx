import { useState } from 'react';
import { BiArrowToTop, BiSolidCart, BiSolidDownArrow, BiSolidUpArrow } from 'react-icons/bi';

import styles from './ProductCard.module.scss';

interface Props {
  description: string;
  image: string;
  orderable: number;
  price: number;
  productId: string;
  productName: string;
  reservable: number;
}

export function ProductCard({
  description,
  image,
  orderable,
  price,
  productId,
  productName,
  reservable,
}: Props){
  const [quantity, setQuantity] = useState(0);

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

        <div className={styles.actions}>
          <label>
            Quantity:
            <input
              placeholder="kg"
              type="number"
            />
          </label>
          <button>
            <BiSolidCart />
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}

