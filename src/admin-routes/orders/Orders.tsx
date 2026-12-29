import { useState } from 'react';

import { TabButtons } from '../../components/TabButtons';
import { useActiveOrders } from '../../hooks/useActiveOrders';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { ActiveOrders } from './ActiveOrders';
import { ACTIVE_ORDERS_TABS, type ActiveOrdersTab, getActiveOrdersTab } from './activeOrdersTabs';
import { OrderHistory } from './OrderHistory';

type Tab = 'History' | ActiveOrdersTab;

const TABS: Tab[] = [...ACTIVE_ORDERS_TABS, 'History'];

export function Orders() {
  const [tab, setTab] = useState<Tab>('To Confirm');
  const { error, isLoading, orders } = useActiveOrders();

  const getOrdersInTab = (tabName: ActiveOrdersTab) => (
    orders.filter(order => getActiveOrdersTab(order) === tabName)
  );

  // Left out until loaded, so the tabs don't show zeros at first
  const counts: Partial<Record<Tab, number>> = isLoading || error ? {} : Object.fromEntries(
    ACTIVE_ORDERS_TABS.map(tabName => [tabName, getOrdersInTab(tabName).length]),
  );

  return (
    <div className={adminCommon.root}>
      <TabButtons
        counts={counts}
        setTab={setTab}
        tab={tab}
        tabs={TABS}
      />

      {tab === 'History' ? (
        <OrderHistory />
      ) : isLoading || error ? (
        <div className={adminCommon.card}>
          {error ? 'Couldn\'t load the orders. Please refresh and try again.' : 'Loading...'}
        </div>
      ) : (
        // Keyed so expanded rows and errors don't carry over between tabs
        <ActiveOrders
          key={tab}
          orders={getOrdersInTab(tab)}
          tab={tab}
        />
      )}
    </div>
  );
}
