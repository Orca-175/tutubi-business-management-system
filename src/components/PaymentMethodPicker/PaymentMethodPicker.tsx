import classNames from 'classnames';
import { useId } from 'react';

import { IS_CASHLESS_AVAILABLE, PAYMENT_METHOD_LABELS, type PaymentMethod } from '../../constants/paymentMethods';
import styles from './PaymentMethodPicker.module.scss';

const OPTIONS: { description: string; isAvailable: boolean; method: PaymentMethod; }[] = [
  {
    description: 'Pay in cash when your order arrives.',
    isAvailable: true,
    method: 'cash',
  },
  {
    description: IS_CASHLESS_AVAILABLE ? 'Pay online before your order is delivered.' : 'Not available yet.',
    isAvailable: IS_CASHLESS_AVAILABLE,
    method: 'cashless',
  },
];

interface Props {
  isDisabled?: boolean;
  onChange: (method: PaymentMethod) => void;
  value: null | PaymentMethod;
}

// Radio options for how the customer pays. Used at checkout, and when following
// through on a reservation.
export function PaymentMethodPicker({ isDisabled = false, onChange, value }: Props) {
  // Keeps the radios of two pickers on one page from sharing a group
  const name = useId();

  return (
    <fieldset
      className={styles.picker}
      disabled={isDisabled}
    >
      <legend className={styles.legend}>Payment Method</legend>

      {OPTIONS.map(option => (
        <label
          className={classNames(styles.option, {
            [styles.optionSelected]: value === option.method,
            [styles.optionUnavailable]: !option.isAvailable,
          })}
          key={option.method}
        >
          <input
            checked={value === option.method}
            disabled={!option.isAvailable}
            name={name}
            onChange={() => onChange(option.method)}
            type="radio"
            value={option.method}
          />
          <div>
            <div className={styles.optionLabel}>{PAYMENT_METHOD_LABELS[option.method]}</div>
            <div className={styles.optionDescription}>{option.description}</div>
          </div>
        </label>
      ))}
    </fieldset>
  );
}
