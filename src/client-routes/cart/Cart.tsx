import { BiListMinus, BiRightArrowAlt } from 'react-icons/bi';

import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import styles from './Cart.module.scss';
import { CartItem } from './CartItem';

export function Cart() {
  return (
    <section>
      <h1 className={clientCommon.pageHeading}>Cart</h1>

      <div className={styles.cartCards}>
        <div className={styles.itemListCard}>
          <div className={styles.cartHeader}>
            <h2>Item List</h2>

            <button
              className={styles.clearCartButton}
            >
              <BiListMinus />
              Clear Cart
            </button>

          </div>

          <div className={styles.itemList}>
            <CartItem />
            <CartItem />
            <CartItem />
          </div>
        </div>

        <div className={styles.orderSummaryCard}>
          <h2>Order Summary</h2>

          <div className={styles.orderSummary}>
            <div>
              <div>Product Name:</div>
              <div>PHP 400</div>
            </div>
            <div>
              <div>Product Name:</div>
              <div>PHP 400</div>
            </div>
            <div>
              <div>Product Name:</div>
              <div>PHP 400</div>
            </div>
          </div>

          <hr className={styles.summaryDivider} />

          <div className={styles.summaryTotal}>
            <div>Total:</div>
            <div>PHP 1200</div>
          </div>

          <button
            className={styles.checkoutButton}
          >
            <BiRightArrowAlt />
            Proceed to Checkout
          </button>
        </div>
      </div>
    </section>
  );
}
