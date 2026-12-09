import { useState } from 'react';

import { TabButtons } from '../../components/TabButtons';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { Suppliers } from './Suppliers';


export function Purchases() {
  const [tab, setTab] = useState('Make Purchase');

  const tabs = ['Make Purchase', 'Suppliers'];

  return (
    <div className={adminCommon.root}>
      <TabButtons
        setTab={setTab}
        tab={tab}
        tabs={tabs}
      />

      {tab === 'Make Purchase' ? (
        <div>Make Purchase tab</div>
      ) : (
        <Suppliers />
      )}
    </div>
  );
}

