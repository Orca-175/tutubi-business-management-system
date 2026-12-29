import type { ReactNode } from 'react';
import type { OrderData } from 'shared/interfaces/firestore-collections';

import { Fragment, useState } from 'react';
import { BiChevronDown, BiChevronUp } from 'react-icons/bi';
import { addressToString, fullNameToString } from 'shared/helpers';

import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { formatBusinessDate, formatPeso } from '../../utils/helpers/formatting';
import { OrderItemList } from './OrderItemList';
import styles from './Orders.module.scss';

export interface OrdersTableColumn {
  heading: string;
  // Centers the column, for cells with a button
  isAction?: boolean;
  render: (order: OrderData) => ReactNode;
}

interface Props {
  // Columns only some tabs have, shown after the common ones
  extraColumns: OrdersTableColumn[];
  orders: OrderData[];
}

const COMMON_COLUMN_COUNT = 8;

export function OrdersTable({ extraColumns, orders }: Props) {
  // docIds of the orders whose item list is expanded
  const [expanded, setExpanded] = useState<string[]>([]);

  return (
    <div className={adminCommon.tableContainer}>
      <table className={adminCommon.tableAdmin}>
        <thead>
          <tr>
            <th>Order no.</th>
            <th>Ordered on</th>
            <th>Customer</th>
            <th>Address</th>
            <th>Total revenue</th>
            <th>Total profit</th>
            <th>Payment method</th>
            {extraColumns.map(column => (
              <th
                className={column.isAction ? adminCommon.tableButtonHeading : undefined}
                key={column.heading}
              >
                {column.heading}
              </th>
            ))}
            <th className={adminCommon.tableButtonHeading}>Item list</th>
          </tr>
        </thead>
        <tbody>
          {orders.map(order => {
            const isExpanded = expanded.includes(order.docId);

            return (
              <Fragment key={order.docId}>
                <tr>
                  {/* Assigned by a function right after the order is placed */}
                  <td>{order.orderNumber > 0 ? order.orderNumber : 'Pending'}</td>
                  <td>{formatBusinessDate(order.createdAt.toMillis())}</td>
                  <td>
                    {order.customerBusinessName}
                    <div className={styles.contactPerson}>
                      {fullNameToString(order.customerName)}
                    </div>
                  </td>
                  <td>
                    <div className={styles.address}>
                      {addressToString(order.customerAddress)}
                    </div>
                  </td>
                  <td>{formatPeso(order.totalRevenue)}</td>
                  <td>{formatPeso(order.totalProfit)}</td>
                  {/* Unset on reservations the customer hasn't committed to */}
                  <td>{order.paymentMethod ?? '--'}</td>
                  {extraColumns.map(column => (
                    <td
                      className={column.isAction ? adminCommon.tableButtonCell : undefined}
                      key={column.heading}
                    >
                      {column.render(order)}
                    </td>
                  ))}
                  <td className={adminCommon.tableButtonCell}>
                    <button
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? 'Hide item list' : 'Show item list'}
                      className={adminCommon.tableButtonNormal}
                      onClick={() => {
                        setExpanded(prev => isExpanded
                          ? prev.filter(id => id !== order.docId)
                          : [...prev, order.docId]);
                      }}
                      type="button"
                    >
                      {isExpanded ? <BiChevronUp /> : <BiChevronDown />}
                    </button>
                  </td>
                </tr>

                {isExpanded &&
                  <tr>
                    <td colSpan={COMMON_COLUMN_COUNT + extraColumns.length}>
                      <OrderItemList itemList={order.itemList} />
                    </td>
                  </tr>
                }
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
