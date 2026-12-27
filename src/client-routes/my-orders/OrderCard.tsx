import type { IconType } from 'react-icons';
import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import { useState } from 'react';
import {
  BiCheck,
  BiCheckDouble,
  BiChevronDown,
  BiChevronUp,
  BiSolidBookmark,
  BiSolidTruck,
  BiTime,
  BiX,
} from 'react-icons/bi';
import { addressToString, roundKg } from 'shared/helpers';

import { formatBusinessDate, formatBusinessDateTime, formatPeso } from '../../utils/helpers/formatting';
import styles from './OrderCard.module.scss';

interface StatusDisplay {
  className: string;
  icon: IconType;
  label: string;
}

// How each status is shown to customers. "Received" reads better to them as
// "Delivered".
const STATUS_DISPLAYS: Record<Order['status'], StatusDisplay> = {
  'Cancelled': { className: styles.statusDanger, icon: BiX, label: 'Cancelled' },
  'Confirmed': { className: styles.statusInfo, icon: BiCheck, label: 'Confirmed' },
  'New': { className: styles.statusInfo, icon: BiTime, label: 'Awaiting Confirmation' },
  'Out for delivery': { className: styles.statusInfo, icon: BiSolidTruck, label: 'Out for Delivery' },
  'Received': { className: styles.statusSuccess, icon: BiCheckDouble, label: 'Delivered' },
  'Reserved': { className: styles.statusInfo, icon: BiSolidBookmark, label: 'Reserved' },
};

const PAYMENT_METHOD_LABELS: Record<NonNullable<Order['paymentMethod']>, string> = {
  cash: 'Cash on delivery',
  cashless: 'Cashless',
};

interface OrderLine {
  image: string;
  name: string;
  pricePerKg: number;
  productId: string;
  quantity: number;
  total: number;
}

interface Props {
  onCancel: () => void;
  order: OrderData;
  // Product pictures by product ID. Orders don't store them.
  productImages: Map<string, string>;
}

export function OrderCard({ onCancel, order, productImages }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);
  // When the card was first shown, for checking whether a reservation is still
  // held. A hold ends at midnight, so this only matters if the page is left
  // open past it, and the security rules have the final say anyway.
  const [shownAtMillis] = useState(() => Date.now());

  const status = STATUS_DISPLAYS[order.status];
  const StatusIcon = status.icon;
  const unreserveAtMillis = order.unreserveAt?.toMillis() ?? null;

  // What the security rules let customers do
  const canCancel = (order.status === 'New' || order.status === 'Reserved') && order.paymentStatus === 'Unpaid';
  const canAddPaymentMethod = order.status === 'Reserved'
    && !order.paymentMethod
    && unreserveAtMillis !== null
    && shownAtMillis < unreserveAtMillis;

  return (
    <div className={styles.orderCard}>
      <div className={styles.header}>
        <div>
          <div className={styles.headerDate}>
            Ordered on: {formatBusinessDate(order.createdAt.toMillis())}
          </div>

          <div>
            <button
              aria-expanded={isExpanded}
              aria-label={isExpanded ? 'Hide order details' : 'Show order details'}
              className={styles.collapseButton}
              onClick={() => setIsExpanded(prev => !prev)}
              type="button"
            >
              {isExpanded ? <BiChevronUp /> : <BiChevronDown />}
            </button>
          </div>
        </div>

        <div>
          <div className={styles.headerStatus}>
            {status.label} <StatusIcon className={status.className} />
          </div>

          <div className={styles.headerPrice}>
            {formatPeso(order.totalRevenue)}
          </div>
        </div>

        <div>
          <div>Order Number: {order.orderNumber > 0 ? order.orderNumber : 'Pending'}</div>
        </div>

        {order.status === 'Reserved' && unreserveAtMillis !== null && (
          <div className={styles.reservationNotice}>
            {order.paymentMethod
              ? 'Payment method has been selected. Waiting for the shop to confirm.'
              : `Reserved until ${formatBusinessDateTime(unreserveAtMillis)}.`}
          </div>
        )}
      </div>

      {isExpanded &&
        <>
          <div className={styles.itemList}>
            {getOrderLines(order.itemList, productImages).map(line => (
              <OrderItem
                key={line.productId}
                line={line}
              />
            ))}
          </div>

          <div className={styles.details}>
            <div>
              Payment:
              <span>
                {order.paymentMethod ? PAYMENT_METHOD_LABELS[order.paymentMethod] : 'Not Selected'}
                {' | '}
                {order.paymentStatus}
              </span>
            </div>
            <div>
              Destination:
              <span>
                {addressToString(order.customerAddress)}
              </span>
            </div>
          </div>

          {(canCancel || canAddPaymentMethod) && (
            <>
              <hr className={styles.divider} />

              <div className={styles.footer}>
                {canCancel && (
                  <button
                    className={styles.cancelButton}
                    onClick={onCancel}
                    type="button"
                  >
                    Cancel Order
                  </button>
                )}

                {/* TODO: Open the reservation checkout once it exists */}
                {canAddPaymentMethod && (
                  <button
                    className={styles.paymentMethodButton}
                    type="button"
                  >
                    Select Payment Method
                  </button>
                )}
              </div>
            </>
          )}
        </>
      }
    </div>
  );
}

// placeOrder gives a product one itemList entry per inventory batch it came
// from. Customers don't care about batches, so entries are combined into one
// line per product. A product's entries share the same price.
function getOrderLines(itemList: Order['itemList'], productImages: Map<string, string>) {
  const lines = new Map<string, OrderLine>();

  for (const item of itemList) {
    const line = lines.get(item.productId);

    if (line) {
      line.quantity = roundKg(line.quantity + item.quantity);
      line.total += item.totalRevenue;
    } else {
      lines.set(item.productId, {
        image: productImages.get(item.productId) ?? '',
        // The name when the order was placed, which is what was bought
        name: item.productName,
        pricePerKg: item.priceSold,
        productId: item.productId,
        quantity: item.quantity,
        total: item.totalRevenue,
      });
    }
  }

  return [...lines.values()];
}

function OrderItem({ line }: { line: OrderLine; }) {
  return (
    <div className={styles.orderItem}>
      {line.image
        ? (
          <img
            alt={line.name}
            src={line.image}
          />
        )
        : <div className={styles.noImage} />}

      <div className={styles.productInfo}>
        <div className={styles.name}>
          {line.name}
        </div>
        <div className={styles.quantityRow}>
          <div className={styles.quantity}>
            {line.quantity} kg × {formatPeso(line.pricePerKg)}/kg
          </div>
          <div>
            {formatPeso(line.total)}
          </div>
        </div>
      </div>
    </div>
  );
}
