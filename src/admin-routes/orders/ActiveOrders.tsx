import type { IconType } from 'react-icons';
import type { OrderData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useState } from 'react';
import { BiCheck, BiCheckDouble, BiSolidTruck, BiX } from 'react-icons/bi';
import { isOrderStepAllowed, type OrderStep } from 'shared/helpers';

import type { ActiveOrdersTab } from './activeOrdersTabs';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { OrderChangedError, takeOrderStep } from '../../firebase/mutations/takeOrderStep';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatBusinessDateTime } from '../../utils/helpers/formatting';
import { OrdersTable, type OrdersTableColumn } from './OrdersTable';

interface Props {
  orders: OrderData[];
  tab: ActiveOrdersTab;
}

const STEP_DISPLAYS: Record<OrderStep, { icon: IconType; label: string; }> = {
  cancel: { icon: BiX, label: 'Cancel' },
  confirm: { icon: BiCheck, label: 'Confirm' },
  markReceived: { icon: BiCheckDouble, label: 'Mark received' },
  sendOut: { icon: BiSolidTruck, label: 'Send out' },
};

const TAB_DISPLAYS: Record<ActiveOrdersTab, { emptyMessage: string; steps: OrderStep[]; }> = {
  'Out for Delivery': { emptyMessage: 'No orders out for delivery.', steps: ['markReceived', 'cancel'] },
  'Reserved': { emptyMessage: 'No reservations on hold.', steps: ['cancel'] },
  'To Confirm': { emptyMessage: 'No orders to confirm.', steps: ['confirm', 'cancel'] },
  'To Deliver': { emptyMessage: 'No orders to deliver.', steps: ['sendOut', 'cancel'] },
};

// One tab of orders that still need something done, with a button for each
// step that can be taken on them
export function ActiveOrders({ orders, tab }: Props) {
  // The step waiting on the confirmation dialog
  const [stepToConfirm, setStepToConfirm] = useState<null | { order: OrderData; step: OrderStep; }>(null);
  // docIds of orders with a step being saved, so it can't be taken twice
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  const { emptyMessage, steps } = TAB_DISPLAYS[tab];

  async function takeStep(order: OrderData, step: OrderStep) {
    setErrorMessage('');
    setSavingIds(prev => [...prev, order.docId]);

    try {
      // The orders are live, so the order moves to its next tab on its own
      await takeOrderStep(order, step);
    } catch (error) {
      if (!(error instanceof OrderChangedError)) {
        console.error('Failed to update the order:', error);
      }

      setErrorMessage(`Couldn't update order no. ${order.orderNumber}: ${
        error instanceof OrderChangedError ? error.message : 'Something went wrong. Please try again.'
      }`);
    } finally {
      setSavingIds(prev => prev.filter(id => id !== order.docId));
    }
  }

  const stepColumns = steps.map((step): OrdersTableColumn => {
    const { icon: StepIcon, label } = STEP_DISPLAYS[step];

    return {
      heading: label,
      isAction: true,
      render: order => {
        const isDisabled = savingIds.includes(order.docId) || !isOrderStepAllowed(order, step);

        return (
          <button
            aria-label={`${label} order no. ${order.orderNumber}`}
            className={classNames(
              isDisabled ? adminCommon.tableButtonOutlinedDisabled :
                step === 'cancel' ? adminCommon.tableButtonOutlinedDanger :
                  adminCommon.tableButtonOutlined,
            )}
            disabled={isDisabled}
            onClick={() => {
              // These can't be undone, so they're confirmed first
              if (step === 'cancel' || step === 'markReceived') {
                setStepToConfirm({ order, step });
              } else {
                takeStep(order, step);
              }
            }}
            type="button"
          >
            <StepIcon />
          </button>
        );
      },
    };
  });

  const heldUntilColumn: OrdersTableColumn = {
    heading: 'Held until',
    render: order => order.unreserveAt ? formatBusinessDateTime(order.unreserveAt.toMillis()) : '--',
  };

  const isCancelling = stepToConfirm?.step === 'cancel';

  return (
    <>
      <div className={adminCommon.card}>
        {errorMessage && (
          <div
            className={classNames(adminModals.formMessage, adminModals.formMessageError)}
            role="alert"
          >
            {errorMessage}
          </div>
        )}

        {orders.length === 0 ? (
          <div className={adminCommon.dataNotFoundMessage}>{emptyMessage}</div>
        ) : (
          <OrdersTable
            extraColumns={tab === 'Reserved' ? [heldUntilColumn, ...stepColumns] : stepColumns}
            orders={orders}
          />
        )}
      </div>

      <ConfirmDialog
        cancelLabel="Go Back"
        confirmLabel={isCancelling ? 'Cancel Order' : 'Mark Received'}
        heading={isCancelling ? 'Cancel Order' : 'Mark Order as Received'}
        isDanger={isCancelling}
        isOpen={stepToConfirm !== null}
        onCancel={() => setStepToConfirm(null)}
        onConfirm={() => {
          if (stepToConfirm) {
            takeStep(stepToConfirm.order, stepToConfirm.step);
          }

          setStepToConfirm(null);
        }}
        theme="admin"
      >
        {stepToConfirm && getConfirmMessage(stepToConfirm.order, stepToConfirm.step)}
      </ConfirmDialog>
    </>
  );
}

function getConfirmMessage(order: OrderData, step: OrderStep) {
  const orderName = `Order no. ${order.orderNumber} by ${order.customerBusinessName}`;

  if (step === 'cancel') {
    return `${orderName} will be cancelled and its stock will be released. This cannot be undone.`;
  }

  return `${orderName} will be recorded as delivered. This cannot be undone.`;
}
