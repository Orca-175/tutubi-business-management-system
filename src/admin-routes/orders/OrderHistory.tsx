import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import { where } from 'firebase/firestore';
import { useState } from 'react';
import { PAST_ORDER_STATUSES } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';

import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { OrdersTable, type OrdersTableColumn } from './OrdersTable';

// Outside the component so they stay the same between renders
const orderConverter = getCollectionConverter<Order>();
const pastOrdersOnly = [where('status', 'in', PAST_ORDER_STATUSES)];

const filterConfig: FilterConfig = {
  normal: [
    {
      field: 'orderNumber',
      label: 'Order no.',
      type: 'text',
    },
    {
      field: 'customerBusinessName',
      label: 'Business name',
      type: 'text',
    },
    {
      field: 'status',
      label: 'Status',
      options: PAST_ORDER_STATUSES,
      type: 'select',
    },
    {
      field: 'paymentMethod',
      label: 'Payment method',
      type: 'select',
    },
  ],
  ranged: [
    {
      field: 'createdAt',
      label: 'Ordered on',
      type: 'date',
    },
  ],
};

const extraColumns: OrdersTableColumn[] = [
  { heading: 'Status', render: order => order.status },
];

// Received and cancelled orders, newest first. These keep growing, so they're
// loaded a page at a time.
export function OrderHistory() {
  const [ordersData, setOrdersData] = useState<OrderData[]>([]);

  const tabledPageValue = useTabledPage(
    collections.orders,
    orderConverter,
    'createdAt',
    setOrdersData,
    20,
    'desc',
    pastOrdersOnly,
  );

  return (
    <TabledPageContext value={tabledPageValue}>
      <TabledPage
        collectionString={collections.orders}
        filterConfig={filterConfig}
        setData={setOrdersData}
      >
        {ordersData.length === 0 ? (
          <div className={adminCommon.dataNotFoundMessage}>No past orders found.</div>
        ) : (
          <OrdersTable
            extraColumns={extraColumns}
            orders={ordersData}
          />
        )}
      </TabledPage>
    </TabledPageContext>
  );
}
