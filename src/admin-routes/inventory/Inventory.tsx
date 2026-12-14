import classNames from 'classnames';
import { useState } from 'react';

import common from '../../styles/common-styles/AdminCommon.module.scss';
import { Products } from './Products';
import { Stock } from './Stock';
import { SupplyOrders } from './SupplyOrders';
import { Yield } from './Yield';

export function Inventory() {
  const [tab, setTab] = useState('Stock');

  // docId of the yield entry to start at and highlight when coming from a
  // supply order's Go to Yield button
  const [yieldTabCursor, setYieldTabCursor] = useState('');

  const tabs = ['Stock', 'Supply Orders', 'Yield', 'Products'];

  return (
    <div className={common.root}>
      <div className={common.tabButtons}>
        {tabs.map(tabName => (
          <button
            className={classNames(tab == tabName && common.tabButtonActive)}
            key={tabName}
            onClick={() => {
              setTab(tabName);
              setYieldTabCursor('');
            }}
          >
            {tabName}
          </button>
        ))}
      </div>

      <hr />

      {tab === 'Stock' ? (
        <Stock />
      ) : tab === 'Supply Orders'  ? (
        <SupplyOrders
          onGoToYield={yieldEntryId => {
            setTab('Yield');
            setYieldTabCursor(yieldEntryId);
          }}
        />
      ) : tab === 'Yield' ? (
        <Yield tabCursor={yieldTabCursor} />
      ) : (
        <Products />
      )}
    </div>
  );
}

