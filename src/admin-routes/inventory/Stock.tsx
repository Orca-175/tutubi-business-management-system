import classNames from 'classnames';
import { useState } from 'react';

import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { AllStock } from './AllStock';
import { Summaries } from './Summaries';

export function Stock () {
  const [tab, setTab] = useState<'All Stock' | 'Summaries'>('Summaries');
  const [productName, setProductName] = useState<string>();

  const tabs: ('All Stock' | 'Summaries')[] = ['Summaries', 'All Stock'];

  return (
    <>
      <div className={classNames(
        adminCommon.innerTabButtons,
        adminCommon.tabButtons,
      )}>
        {tabs.map(tabName => (
          <button
            className={classNames(tab == tabName && adminCommon.tabButtonActive)}
            key={tabName}
            onClick={() => {
              setTab(tabName);
              // Only filter by a product when coming from its summary
              setProductName(undefined);
            }}
          >
            {tabName}
          </button>
        ))}
      </div>

      {tab === 'Summaries' ? (
        <Summaries
          setProductName={setProductName}
          setTab={setTab}
        />
      ) : (
        <AllStock
          productNameToFilter={productName}
        />
      )}
    </>
  );
}

