import classNames from 'classnames';
import { useContext, useState } from 'react';

import { AuthContext } from '../../context/AuthContext';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { Account } from './Account';
import { PageVisibility } from './PageVisibility';
import { Profile } from './Profile';

export function AdminSettings() {
  const { isSuperuser } = useContext(AuthContext);

  const [tab, setTab] = useState(isSuperuser ? 'Account' : 'Profile');

  const tabs = [isSuperuser ? [] : 'Profile', 'Account', !isSuperuser ? [] : 'Page Visibility'].flat();

  return (
    <div className={adminCommon.root}>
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

      {tab === 'Profile' ? (
        <Profile />
      ) : tab === 'Account' ? (
        <Account />
      ) : tab === 'Page Visibility' && (
        <PageVisibility />
      )}
    </div>
  );
}

