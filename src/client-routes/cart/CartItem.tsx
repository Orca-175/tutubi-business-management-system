import styles from './CartItem.module.scss';
import placeholderImage from '../../assets/pork/Pork_Belly_Liempo.avif';
import { BiMinus } from 'react-icons/bi';

export function CartItem() {
  return (
    <div className={styles.itemCard}>
      <img
        className={styles.productImage}
        src={placeholderImage}
      />

      <div className={styles.itemInfo}>
        <div className={styles.topRow}>
          <h3 className={styles.productName}>Product Name</h3>
          <button
            className={styles.removeButton}
          >
            <BiMinus />
          </button>
        </div>

        <div className={styles.itemMessage}>
          The quick brown fox jumps over the lazy dog.
        </div>

        <div className={styles.bottomRow}>
          <label className={styles.quantity}>
            Quantity:
            <input
              placeholder="kg"
              type="number"
            />
          </label>

          <div className={styles.price}>
            PHP 40/kg
          </div>
        </div>
      </div>
    </div>
  );
}
