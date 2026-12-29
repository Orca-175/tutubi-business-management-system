import type { OrderData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Link } from 'react-router';
import { ACTIVE_ORDER_STATUSES, PAST_ORDER_STATUSES } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { PaymentMethod } from '../../constants/paymentMethods';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { PaymentMethodPicker } from '../../components/PaymentMethodPicker/PaymentMethodPicker';
import { db } from '../../firebase/firebase';
import { useMyOrders } from '../../hooks/useMyOrders';
import { useStorefrontProducts } from '../../hooks/useStorefrontProducts';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import { formatBusinessDateTime, formatPeso } from '../../utils/helpers/formatting';
import styles from './MyOrders.module.scss';
import { OrderCard } from './OrderCard';

const PAST_PAGE_SIZE = 20;

type Tab = 'active' | 'past';

export function MyOrders() {
  const [currentTab, setCurrentTab] = useState<Tab>('active');
  const [hasOpenedPast, setHasOpenedPast] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<null | OrderData>(null);
  const [errorMessage, setErrorMessage] = useState('');
  // The reservation the customer is choosing a payment method for
  const [orderToCommit, setOrderToCommit] = useState<null | OrderData>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on delivery');
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitErrorMessage, setCommitErrorMessage] = useState('');

  // Active orders are few, so they're all loaded, which also gives their
  // count. Past orders keep growing, so they're loaded a page at a time, and
  // only once the tab is first opened.
  const activeOrders = useMyOrders(ACTIVE_ORDER_STATUSES);
  const pastOrders = useMyOrders(PAST_ORDER_STATUSES, { isEnabled: hasOpenedPast, pageSize: PAST_PAGE_SIZE });
  const shownOrders = currentTab === 'active' ? activeOrders : pastOrders;

  // For the product pictures, which orders don't store
  const { products } = useStorefrontProducts();
  const productImages = new Map(products.map(product => [product.docId, product.imageUrl]));

  function openTab(tab: Tab) {
    setCurrentTab(tab);

    if (tab === 'past') {
      setHasOpenedPast(true);
    }
  }

  // The security rules only let customers cancel unpaid orders that haven't
  // been confirmed. handleOrderWrites then releases their stock.
  async function cancelOrder(order: OrderData) {
    setErrorMessage('');

    try {
      await updateDoc(doc(db, collections.orders, order.docId), { status: 'Cancelled' });
    } catch (error) {
      console.error('Failed to cancel the order:', error);
      setErrorMessage('Couldn\'t cancel the order. It may have been confirmed already. Please refresh and try again.');
    }
  }

  function openPaymentMethodDialog(order: OrderData) {
    setOrderToCommit(order);
    setPaymentMethod('Cash on delivery');
    setCommitErrorMessage('');
  }

  // Choosing a payment method turns a reservation into an order for the shop
  // to confirm. The security rules only allow it once, and only while the
  // reservation is still held.
  async function commitToReservation(order: OrderData) {
    setIsCommitting(true);
    setCommitErrorMessage('');

    try {
      await updateDoc(doc(db, collections.orders, order.docId), { paymentMethod });
      setOrderToCommit(null);
    } catch (error) {
      console.error('Failed to set the payment method:', error);
      setCommitErrorMessage('Couldn\'t confirm the reservation. It may have ended or been cancelled. Please refresh and try again.');
    } finally {
      setIsCommitting(false);
    }
  }

  const getMessage = () => {
    if (shownOrders.error) {
      return 'Couldn\'t load your orders. Please try again later.';
    } else if (shownOrders.isLoading) {
      return 'Loading your orders...';
    } else if (shownOrders.orders.length === 0) {
      return currentTab === 'active'
        ? <>You have no active orders. <Link className={styles.link} to="/">Browse products</Link></>
        : 'You have no past orders yet.';
    }

    return null;
  };

  const message = getMessage();

  return (
    <section>
      <h1 className={clientCommon.pageHeading}>My Orders</h1>

      <div className={styles.orderList}>
        <div className={styles.tabs}>
          <button
            className={classNames(styles.chip, { [styles.chipActive]: currentTab === 'active' })}
            onClick={() => openTab('active')}
            type="button"
          >
            Active{activeOrders.isLoading ? '' : ` (${activeOrders.orders.length})`}
          </button>
          <button
            className={classNames(styles.chip, { [styles.chipActive]: currentTab === 'past' })}
            onClick={() => openTab('past')}
            type="button"
          >
            Past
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

        {message
          ? <p className={styles.message}>{message}</p>
          : shownOrders.orders.map(order => (
            <OrderCard
              key={order.docId}
              onCancel={() => setOrderToCancel(order)}
              onSelectPaymentMethod={() => openPaymentMethodDialog(order)}
              order={order}
              productImages={productImages}
            />
          ))}

        {!message && shownOrders.hasMore && (
          <div className={styles.showMoreContainer}>
            <button
              className={styles.showMoreButton}
              disabled={shownOrders.isLoadingMore}
              onClick={shownOrders.showMore}
              type="button"
            >
              Show More
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        cancelLabel="Keep Order"
        confirmLabel="Cancel Order"
        heading="Cancel this order?"
        isDanger
        isOpen={orderToCancel !== null}
        onCancel={() => setOrderToCancel(null)}
        onConfirm={() => {
          if (orderToCancel) {
            cancelOrder(orderToCancel);
          }

          setOrderToCancel(null);
        }}
      >
        {orderToCancel?.status === 'Reserved'
          ? 'The quantities set aside for this reservation will be released. You can\'t undo this.'
          : 'The shop won\'t prepare this order. You can\'t undo this.'}
      </ConfirmDialog>

      <ConfirmDialog
        confirmLabel={isCommitting ? 'Confirming...' : 'Confirm Order'}
        heading="Select Payment Method"
        isBusy={isCommitting}
        isOpen={orderToCommit !== null}
        onCancel={() => setOrderToCommit(null)}
        onConfirm={() => {
          if (orderToCommit) {
            commitToReservation(orderToCommit);
          }
        }}
      >
        {orderToCommit && (
          <div className={styles.reservationMessage}>
            <div className={styles.detailLines}>
              <div>
                <span>
                  Order Total:
                </span>
                <span>
                  {formatPeso(orderToCommit.totalRevenue)}
                </span>
              </div>
              {orderToCommit.unreserveAt && (
                <div>
                  <span>
                    Reserved Until:
                  </span>
                  <span>
                    {formatBusinessDateTime(orderToCommit.unreserveAt.toMillis())}
                  </span>
                </div>
              )}
            </div>

            <PaymentMethodPicker
              isDisabled={isCommitting}
              onChange={setPaymentMethod}
              value={paymentMethod}
            />

            {commitErrorMessage && (
              <p
                className={styles.errorMessage}
                role="alert"
              >
                {commitErrorMessage}
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </section>
  );
}
