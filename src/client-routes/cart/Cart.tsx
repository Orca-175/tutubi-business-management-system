import type { CartItem as CartItemType } from 'shared/interfaces/firestore-collections';

import { useState } from 'react';
import { BiListMinus, BiRightArrowAlt } from 'react-icons/bi';
import { isValidQuantityKg, roundKg } from 'shared/helpers';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { useCart } from '../../hooks/useCart';
import { type StorefrontProduct, useStorefrontProducts } from '../../hooks/useStorefrontProducts';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import styles from './Cart.module.scss';
import { CartItem } from './CartItem';

interface CartRow {
  item: CartItemType;
  message: string;
  product: StorefrontProduct | undefined; // Undefined when it no longer exists
  productId: string;
}

export function Cart() {
  const { clearCart, isLoading: isCartLoading, items, removeItem, setItemQuantity } = useCart();
  const { error: productsError, isLoading: isProductsLoading, products } = useStorefrontProducts();
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const productsById = new Map(products.map(product => [product.docId, product]));

  const rows: CartRow[] = Object.entries(items)
    .map(([productId, item]) => {
      const product = productsById.get(productId);

      return { item, message: getItemMessage(item, product), product, productId };
    })
    .sort((a, b) => getAddedAtMillis(a.item) - getAddedAtMillis(b.item));

  // Items that can be priced. Ones with too little stock are still counted,
  // since the customer may only need to lower the quantity.
  const pricedRows = rows.filter(row => row.product && isValidQuantityKg(row.item.quantity));
  const total = pricedRows.reduce((sum, row) => sum + row.product!.price * row.item.quantity, 0);

  // Cart writes show up locally right away, so only failures need handling
  async function runCartWrite(write: () => Promise<void>) {
    setErrorMessage('');

    try {
      await write();
    } catch (error) {
      console.error('Failed to update the cart:', error);
      setErrorMessage('Couldn\'t update your cart. Please try again.');
    }
  }

  const getListMessage = () => {
    if (productsError) {
      return 'Couldn\'t load the products. Please try again later.';
    } else if (isCartLoading || isProductsLoading) {
      return 'Loading your cart...';
    } else if (rows.length === 0) {
      return 'Your cart is empty.';
    }

    return null;
  };

  const listMessage = getListMessage();

  return (
    <section>
      <h1 className={clientCommon.pageHeading}>Cart</h1>

      <div className={styles.cartCards}>
        <div className={styles.itemListCard}>
          <div className={styles.cartHeader}>
            <h2>Item List</h2>

            <button
              className={styles.clearCartButton}
              disabled={rows.length === 0}
              onClick={() => setIsClearDialogOpen(true)}
              type="button"
            >
              <BiListMinus />
              Clear Cart
            </button>
          </div>

          {errorMessage && (
            <p
              className={styles.errorMessage}
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          {listMessage
            ? <p className={styles.listMessage}>{listMessage}</p>
            : (
              <div className={styles.itemList}>
                {rows.map(({ item, message, product, productId }) => (
                  <CartItem
                    image={product?.imageUrl ?? ''}
                    isUnavailable={!product}
                    key={productId}
                    message={message}
                    name={product?.name ?? 'Unavailable product'}
                    onQuantityChange={quantity => runCartWrite(() => setItemQuantity(productId, quantity))}
                    onRemove={() => runCartWrite(() => removeItem(productId))}
                    price={product?.price ?? null}
                    quantity={item?.quantity}
                  />
                ))}
              </div>
            )}
        </div>

        <div className={styles.orderSummaryCard}>
          <h2>Order Summary</h2>

          <div className={styles.orderSummary}>
            {pricedRows.map(({ item, product, productId }) => (
              <div key={productId}>
                <div>{product!.name}:</div>
                <div>{formatPeso(product!.price * item.quantity)}</div>
              </div>
            ))}
          </div>

          <hr className={styles.summaryDivider} />

          <div className={styles.summaryTotal}>
            <div>Total:</div>
            <div>{formatPeso(total)}</div>
          </div>

          {/* TODO: Checkout. Where customers choose ordering or reserving is
              still to be decided. */}
          <button
            className={styles.checkoutButton}
            type="button"
          >
            <BiRightArrowAlt />
            Proceed to Checkout
          </button>
        </div>
      </div>

      <ConfirmDialog
        confirmLabel="Clear Cart"
        heading="Clear your cart?"
        isDanger
        isOpen={isClearDialogOpen}
        onCancel={() => setIsClearDialogOpen(false)}
        onConfirm={() => {
          setIsClearDialogOpen(false);
          runCartWrite(clearCart);
        }}
      >
        This removes every item from your cart. You can't undo this.
      </ConfirmDialog>
    </section>
  );
}

// Rounds to the centavo and drops trailing zeros, like the product cards
function formatPeso(amount: number) {
  return `PHP ${(Math.round(amount * 100) / 100).toLocaleString('en-PH')}`;
}

// Cart items aren't checked by the security rules, so addedAt may be missing
function getAddedAtMillis(item: CartItemType) {
  return typeof item?.addedAt?.toMillis === 'function' ? item.addedAt.toMillis() : 0;
}

// What's wrong with an item, or an empty string if nothing is. Stock is
// compared with the orderable quantity for now, the larger of the two limits,
// until it's decided where customers choose between ordering and reserving.
function getItemMessage(item: CartItemType, product: StorefrontProduct | undefined) {
  if (!product) {
    return 'This product is no longer available. Please remove it from your cart.';
  } else if (!isValidQuantityKg(item?.quantity)) {
    return 'Enter a quantity in steps of 0.5 kg.';
  } else if (product.orderableQuantity <= 0) {
    return 'Out of stock.';
  } else if (item.quantity > product.orderableQuantity) {
    return `Only ${product.orderableQuantity} kg available.`;
  }

  return '';
}
