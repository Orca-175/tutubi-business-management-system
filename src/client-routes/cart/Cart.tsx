import type { Shortage } from 'shared/interfaces';
import type { CartItem as CartItemType } from 'shared/interfaces/firestore-collections';

import { FunctionsError } from 'firebase/functions';
import { useState } from 'react';
import { BiListCheck, BiListMinus, BiRightArrowAlt } from 'react-icons/bi';
import { useLocation, useNavigate } from 'react-router';
import { getUnreserveAtMillis, isValidQuantityKg } from 'shared/helpers';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { getShortages, placeOrder } from '../../firebase/callable-functions/placeOrder';
import { useCart } from '../../hooks/useCart';
import { useClientAuth } from '../../hooks/useClientAuth';
import { type StorefrontProduct, useStorefrontProducts } from '../../hooks/useStorefrontProducts';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import { formatBusinessDateTime, formatPeso } from '../../utils/helpers/formatting';
import styles from './Cart.module.scss';
import { CartItem } from './CartItem';

interface CartRow {
  item: CartItemType;
  message: string;
  product: StorefrontProduct | undefined; // Undefined when it no longer exists
  productId: string;
}

// The reserve dialog either confirms the reservation, or lists the items that
// can't be reserved in the quantities asked for
type ReserveDialog =
  | null
  | { heldUntilMillis: number; kind: 'confirm'; }
  | { kind: 'shortages'; shortages: Shortage[]; };

export function Cart() {
  const { clearCart, isLoading: isCartLoading, items, removeItem, removeItems, setItemQuantity } = useCart();
  const { error: productsError, isLoading: isProductsLoading, products } = useStorefrontProducts();
  const { client } = useClientAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [reserveDialog, setReserveDialog] = useState<ReserveDialog>(null);
  const [isReserving, setIsReserving] = useState(false);
  const [reserveErrorMessage, setReserveErrorMessage] = useState('');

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

  // Every item has to be a real product with a valid quantity. Stock is
  // checked when the dialog opens, so the customer is told what's short.
  const canReserve = !isCartLoading
    && !isProductsLoading
    && rows.length > 0
    && rows.every(row => row.product && isValidQuantityKg(row.item.quantity));

  function openReserveDialog() {
    // placeOrder copies the business name and address into the order. The
    // profile page sends the customer back here after saving.
    if (!client) {
      navigate('/profile', { state: { from: location } });
      return;
    }

    // Reservations need stock that stays fresh through the hold, so their
    // limit is the reservable quantity, not the orderable one the item
    // messages use
    const shortages: Shortage[] = rows
      .filter(row => row.item.quantity > row.product!.reservableQuantity)
      .map(row => ({
        available: row.product!.reservableQuantity,
        availableToOrder: row.product!.orderableQuantity,
        productId: row.productId,
        productName: row.product!.name,
        requested: row.item.quantity,
      }));

    setReserveErrorMessage('');
    setReserveDialog(shortages.length > 0
      ? { kind: 'shortages', shortages }
      : { heldUntilMillis: getHeldUntilMillis(), kind: 'confirm' });
  }

  async function reserve() {
    setIsReserving(true);
    setReserveErrorMessage('');

    try {
      await placeOrder({
        isReservation: true,
        items: rows.map(row => ({ productId: row.productId, quantity: row.item.quantity })),
      });
    } catch (error) {
      // Stock can change between opening the dialog and confirming
      const shortages = getShortages(error);

      if (shortages) {
        setReserveDialog({ kind: 'shortages', shortages });
      } else {
        console.error('Failed to reserve:', error);
        setReserveErrorMessage(getReserveErrorMessage(error));
      }

      setIsReserving(false);
      return;
    }

    // Only what was reserved, in case something was added in another tab
    try {
      await removeItems(rows.map(row => row.productId));
    } catch (error) {
      // The reservation is placed either way, so the customer is still sent on
      console.error('Reserved, but couldn\'t remove the items from the cart:', error);
    }

    navigate('/my-orders');
  }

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

          <div className={styles.orderButtons}>
            <button
              className={styles.reserveButton}
              disabled={!canReserve}
              onClick={openReserveDialog}
              type="button"
            >
              <BiListCheck />
              Reserve Items
            </button>
            {/* TODO: Checkout for orders placed now */}
            <button
              className={styles.checkoutButton}
              type="button"
            >
              <BiRightArrowAlt />
              Proceed to Checkout
            </button>
          </div>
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

      <ConfirmDialog
        cancelLabel={reserveDialog?.kind === 'shortages' ? 'Back to Cart' : 'Cancel'}
        confirmLabel={isReserving ? 'Reserving...' : 'Reserve'}
        heading={reserveDialog?.kind === 'shortages' ? 'Some items can\'t be reserved' : 'Reserve these items?'}
        isBusy={isReserving}
        isOpen={reserveDialog !== null}
        onCancel={() => setReserveDialog(null)}
        onConfirm={reserveDialog?.kind === 'confirm' ? reserve : undefined}
      >
        {reserveDialog?.kind === 'shortages' && (
          <>
            <p>There is not enough reservable stock for the following items:</p>
            <ul className={styles.dialogList}>
              {reserveDialog.shortages.map(shortage => (
                <li key={shortage.productId}>
                  {shortage.productName}: {shortage.available} kg reservable
                  {shortage.availableToOrder > shortage.available && ` (${shortage.availableToOrder} kg if ordered now)`}
                </li>
              ))}
            </ul>
            <p>Lower the quantities, or order these items now instead.</p>
          </>
        )}

        {reserveDialog?.kind === 'confirm' && (
          <>
            <p>
              These items will be reserved until
              {' '}<strong>{formatBusinessDateTime(reserveDialog.heldUntilMillis)}</strong>:
            </p>
            <ul className={styles.dialogList}>
              {rows.map(row => (
                <li key={row.productId}>{row.product?.name}: {row.item.quantity} kg</li>
              ))}
            </ul>
            <p>
              Select a payment method for this order in My Orders to confirm it.
            </p>

            {reserveErrorMessage && (
              <p
                className={styles.errorMessage}
                role="alert"
              >
                {reserveErrorMessage}
              </p>
            )}
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}

// Cart items aren't checked by the security rules, so addedAt may be missing
function getAddedAtMillis(item: CartItemType) {
  return typeof item?.addedAt?.toMillis === 'function' ? item.addedAt.toMillis() : 0;
}

// When a reservation placed now would be released: the same midnight
// placeOrder will store as its unreserveAt. Outside the component, since it
// reads the clock.
function getHeldUntilMillis() {
  return getUnreserveAtMillis(Date.now());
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

// placeOrder's own messages are written for customers, for problems the cart
// can't catch beforehand, such as a product deleted a moment ago
function getReserveErrorMessage(error: unknown) {
  if (error instanceof FunctionsError
    && (error.code === 'functions/not-found' || error.code === 'functions/invalid-argument')) {
    return error.message;
  }

  return 'Couldn\'t place the reservation. Please try again.';
}
