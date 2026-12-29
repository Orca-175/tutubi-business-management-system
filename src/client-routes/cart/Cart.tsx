import type { Shortage } from 'shared/interfaces';
import type { CartItem as CartItemType } from 'shared/interfaces/firestore-collections';

import { FunctionsError } from 'firebase/functions';
import { useState } from 'react';
import { BiListCheck, BiListMinus, BiRightArrowAlt } from 'react-icons/bi';
import { useLocation, useNavigate } from 'react-router';
import { getUnreserveAtMillis, isValidQuantityKg } from 'shared/helpers';

import type { PaymentMethod } from '../../constants/paymentMethods';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { getShortages, placeOrder } from '../../firebase/callable-functions/placeOrder';
import { useCart } from '../../hooks/useCart';
import { useClientAuth } from '../../hooks/useClientAuth';
import { type StorefrontProduct, useStorefrontProducts } from '../../hooks/useStorefrontProducts';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import { formatBusinessDateTime, formatPeso } from '../../utils/helpers/formatting';
import styles from './Cart.module.scss';
import { CartItem } from './CartItem';
import { CheckoutDetails } from './CheckoutDetails';

interface CartRow {
  item: CartItemType;
  message: string;
  product: StorefrontProduct | undefined; // Undefined when it no longer exists
  productId: string;
}

// Reserving and checking out share one dialog. It confirms the reservation,
// shows the checkout details, or lists the items that are short for the kind
// of order the customer chose.
type OrderDialog =
  | null
  | { heldUntilMillis: number; kind: 'reserve'; }
  | { isReservation: boolean; kind: 'shortages'; shortages: Shortage[]; }
  | { kind: 'checkout'; };

export function Cart() {
  const { clearCart, isLoading: isCartLoading, items, removeItem, removeItems, setItemQuantity } = useCart();
  const { error: productsError, isLoading: isProductsLoading, products } = useStorefrontProducts();
  const { client } = useClientAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [orderDialog, setOrderDialog] = useState<OrderDialog>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderErrorMessage, setOrderErrorMessage] = useState('');
  // Cash is the only method customers can choose for now
  const [paymentMethod, setPaymentMethod] = useState<null | PaymentMethod>('Cash on delivery');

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
  const canPlaceOrder = !isCartLoading
    && !isProductsLoading
    && rows.length > 0
    && rows.every(row => row.product && isValidQuantityKg(row.item.quantity));

  function openOrderDialog(isReservation: boolean) {
    // placeOrder copies the business name and address into the order. The
    // profile page sends the customer back here after saving.
    if (!client) {
      navigate('/profile', { state: { from: location } });
      return;
    }

    // Reservations need stock that stays fresh through the hold, so their
    // limit is the reservable quantity. Orders placed now use the orderable
    // quantity, which the item messages already warn about.
    const shortages: Shortage[] = rows
      .filter(row => row.item.quantity > getLimit(row.product!, isReservation))
      .map(row => ({
        available: getLimit(row.product!, isReservation),
        availableToOrder: row.product!.orderableQuantity,
        productId: row.productId,
        productName: row.product!.name,
        requested: row.item.quantity,
      }));

    setOrderErrorMessage('');

    if (shortages.length > 0) {
      setOrderDialog({ isReservation, kind: 'shortages', shortages });
    } else if (isReservation) {
      setOrderDialog({ heldUntilMillis: getHeldUntilMillis(), kind: 'reserve' });
    } else {
      setOrderDialog({ kind: 'checkout' });
    }
  }

  async function placeCartOrder(isReservation: boolean) {
    // Reservations choose a payment method later, from My Orders
    if (!isReservation && !paymentMethod) {
      setOrderErrorMessage('Choose a payment method.');
      return;
    }

    setIsPlacingOrder(true);
    setOrderErrorMessage('');

    try {
      await placeOrder({
        isReservation,
        items: rows.map(row => ({ productId: row.productId, quantity: row.item.quantity })),
        ...(!isReservation && { paymentMethod: paymentMethod! }),
      });
    } catch (error) {
      // Stock can change between opening the dialog and confirming
      const shortages = getShortages(error);

      if (shortages) {
        setOrderDialog({ isReservation, kind: 'shortages', shortages });
      } else {
        console.error('Failed to place the order:', error);
        setOrderErrorMessage(getOrderErrorMessage(error, isReservation));
      }

      setIsPlacingOrder(false);
      return;
    }

    // Only what was ordered, in case something was added in another tab
    try {
      await removeItems(rows.map(row => row.productId));
    } catch (error) {
      // The order is placed either way, so the customer is still sent on
      console.error('Ordered, but couldn\'t remove the items from the cart:', error);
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
              disabled={!canPlaceOrder}
              onClick={() => openOrderDialog(true)}
              type="button"
            >
              <BiListCheck />
              Reserve Items
            </button>
            <button
              className={styles.checkoutButton}
              disabled={!canPlaceOrder}
              onClick={() => openOrderDialog(false)}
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
        cancelLabel={orderDialog?.kind === 'shortages' ? 'Back to Cart' : 'Cancel'}
        confirmLabel={getConfirmLabel(orderDialog, isPlacingOrder)}
        heading={getOrderDialogHeading(orderDialog)}
        isBusy={isPlacingOrder}
        isOpen={orderDialog !== null}
        onCancel={() => setOrderDialog(null)}
        onConfirm={orderDialog && orderDialog.kind !== 'shortages'
          ? () => placeCartOrder(orderDialog.kind === 'reserve')
          : undefined}
      >
        {orderDialog?.kind === 'shortages' && (
          orderDialog.isReservation
            ? (
              <>
                <p>There is not enough reservable stock for the following items:</p>
                <ul className={styles.dialogList}>
                  {orderDialog.shortages.map(shortage => (
                    <li key={shortage.productId}>
                      {shortage.productName}: {shortage.available} kg reservable
                      {shortage.availableToOrder > shortage.available && ` (${shortage.availableToOrder} kg if ordered now)`}
                    </li>
                  ))}
                </ul>
                <p>Lower the quantities, or order these items now instead.</p>
              </>
            )
            : (
              <>
                <p>There is not enough stock for the following items:</p>
                <ul className={styles.dialogList}>
                  {orderDialog.shortages.map(shortage => (
                    <li key={shortage.productId}>
                      {shortage.productName}: {shortage.available} kg available
                    </li>
                  ))}
                </ul>
                <p>Lower the quantities to continue.</p>
              </>
            )
        )}

        {orderDialog?.kind === 'reserve' && (
          <>
            <p>
              These items will be reserved until
              {' '}<strong>{formatBusinessDateTime(orderDialog.heldUntilMillis)}</strong>:
            </p>
            <ul className={styles.dialogList}>
              {rows.map(row => (
                <li key={row.productId}>{row.product?.name}: {row.item.quantity} kg</li>
              ))}
            </ul>
            <p>
              Select a payment method for this order in My Orders to confirm it.
            </p>
          </>
        )}

        {orderDialog?.kind === 'checkout' && client && (
          <CheckoutDetails
            client={client}
            isDisabled={isPlacingOrder}
            lines={pricedRows.map(row => ({
              name: row.product!.name,
              productId: row.productId,
              quantity: row.item.quantity,
              total: row.product!.price * row.item.quantity,
            }))}
            onPaymentMethodChange={setPaymentMethod}
            paymentMethod={paymentMethod}
            total={total}
          />
        )}

        {orderErrorMessage && (
          <p
            className={styles.errorMessage}
            role="alert"
          >
            {orderErrorMessage}
          </p>
        )}
      </ConfirmDialog>
    </section>
  );
}

// Cart items aren't checked by the security rules, so addedAt may be missing
function getAddedAtMillis(item: CartItemType) {
  return typeof item?.addedAt?.toMillis === 'function' ? item.addedAt.toMillis() : 0;
}

function getConfirmLabel(orderDialog: OrderDialog, isPlacingOrder: boolean) {
  if (orderDialog?.kind === 'reserve') {
    return isPlacingOrder ? 'Reserving...' : 'Reserve';
  } else if (orderDialog?.kind === 'checkout') {
    return isPlacingOrder ? 'Placing Order...' : 'Place Order';
  }

  return undefined;
}

// When a reservation placed now would be released: the same midnight
// placeOrder will store as its unreserveAt. Outside the component, since it
// reads the clock.
function getHeldUntilMillis() {
  return getUnreserveAtMillis(Date.now());
}

// What's wrong with an item, or an empty string if nothing is. Stock is
// compared with the orderable quantity, the larger of the two limits.
// Reserving checks the reservable quantity when its dialog opens.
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

// How much of a product the chosen kind of order can take
function getLimit(product: StorefrontProduct, isReservation: boolean) {
  return isReservation ? product.reservableQuantity : product.orderableQuantity;
}

function getOrderDialogHeading(orderDialog: OrderDialog) {
  switch (orderDialog?.kind) {
    case 'checkout':
      return 'Checkout';
    case 'reserve':
      return 'Reserve Items';
    case 'shortages':
      return orderDialog.isReservation ? 'Some items can\'t be reserved' : 'Some items are short';
    default:
      return '';
  }
}

// placeOrder's own messages are written for customers, for problems the cart
// can't catch beforehand, such as a product deleted a moment ago
function getOrderErrorMessage(error: unknown, isReservation: boolean) {
  if (error instanceof FunctionsError
    && (error.code === 'functions/not-found' || error.code === 'functions/invalid-argument')) {
    return error.message;
  }

  return isReservation
    ? 'Couldn\'t place the reservation. Please try again.'
    : 'Couldn\'t place the order. Please try again.';
}
