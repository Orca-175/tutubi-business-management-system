import { useState } from 'react';

import { TabButtons } from '../../components/TabButtons';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { MakePurchase } from './MakePurchase';
import { Suppliers } from './Suppliers';


export function Purchases() {
  const [tab, setTab] = useState('All Purchases');

  const tabs = ['All Purchases', 'Suppliers'];

  return (
    <div className={adminCommon.root}>
      <TabButtons
        setTab={setTab}
        tab={tab}
        tabs={tabs}
      />

      {tab === 'All Purchases' ? (
        <MakePurchase />
      ) : (
        <Suppliers />
      )}
    </div>
  );
}

