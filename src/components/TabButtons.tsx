import classNames from 'classnames';

import adminCommon from '../styles/common-styles/AdminCommon.module.scss';

interface Props<T extends string> {
  // Number shown beside a tab's name, for the tabs that have one
  counts?: Partial<Record<T, number>>;
  setTab: (tab: T) => void;
  tab: T;
  tabs: T[];
}

export function TabButtons<T extends string>({
  counts,
  setTab,
  tab,
  tabs,
}: Props<T>) {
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
            {tabName}{counts?.[tabName] !== undefined && ` (${counts[tabName]})`}
          </button>
        ))}
      </div>

      <hr />
    </>
  );
}
