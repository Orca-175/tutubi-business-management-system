import type { ClientData } from 'shared/interfaces/firestore-collections';

import { Link, useLocation } from 'react-router';
import { addressToString, fullNameToString } from 'shared/helpers';

import type { PaymentMethod } from '../../constants/paymentMethods';

import { PaymentMethodPicker } from '../../components/PaymentMethodPicker/PaymentMethodPicker';
import { formatPeso } from '../../utils/helpers/formatting';
import styles from './CheckoutDetails.module.scss';

export interface CheckoutLine {
  name: string;
  productId: string;
  quantity: number; // kg
  total: number;
}

interface Props {
  client: ClientData;
  isDisabled: boolean;
  lines: CheckoutLine[];
  onPaymentMethodChange: (method: PaymentMethod) => void;
  paymentMethod: null | PaymentMethod;
  total: number;
}

// What the customer reviews before placing an order: the items, where they're
// delivered, and how to pay. Kept apart from the dialog it's shown in, so
// checkout can move to a page of its own if it grows.
export function CheckoutDetails({
  client,
  isDisabled,
  lines,
  onPaymentMethodChange,
  paymentMethod,
  total,
}: Props) {
  const location = useLocation();

  return (
    <div className={styles.details}>
      <section>
        <h3 className={styles.heading}>Items</h3>
        <ul className={styles.lines}>
          {lines.map(line => (
            <li key={line.productId}>
              <span>{line.name} * {line.quantity} kg:</span>
              <span>{formatPeso(line.total)}</span>
            </li>
          ))}
        </ul>
        <div className={styles.total}>
          <span>Total:</span>
          <span>{formatPeso(total)}</span>
        </div>
      </section>

      <section>
        <div className={styles.headingRow}>
          <h3 className={styles.heading}>Delivery Details</h3>
          {/* The profile page sends the customer back to the cart after saving */}
          <Link
            className={styles.link}
            state={{ from: location }}
            to="/profile"
          >
            Edit
          </Link>
        </div>
        <ul className={styles.lines}>
          <li>
            <span>Business Name:</span>
            <span>{client.businessName}</span>
          </li>
          <li>
            <span>Contact Name:</span>
            <span>{fullNameToString(client.name)}</span>
          </li>
          <li>
            <span>Address:</span>
            <span>{addressToString(client.address)}</span>
          </li>
        </ul>
      </section>

      <PaymentMethodPicker
        isDisabled={isDisabled}
        onChange={onPaymentMethodChange}
        value={paymentMethod}
      />
    </div>
  );
}
