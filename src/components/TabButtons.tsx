import type { Dispatch, SetStateAction } from 'react';

import classNames from 'classnames';

import adminCommon from '../styles/common-styles/AdminCommon.module.scss';

interface Props {
  setTab: Dispatch<SetStateAction<string>>;
  tab: string;
  tabs: string[];
}

export function TabButtons({
  setTab,
  tab,
  tabs,
}: Props) {
  return (
    <>
      <div className={adminCommon.tabButtons}>
        {tabs.map(tabName => (
          <button
            className={classNames(tab == tabName && adminCommon.tabButtonActive)}
            key={tabName}
            onClick={() => {
              setTab(tabName);
            }}
          >
            {tabName}
          </button>
        ))}
      </div>

      <hr />
    </>
  );
}

