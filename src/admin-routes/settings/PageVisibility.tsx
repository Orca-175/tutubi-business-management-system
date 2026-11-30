import type { Settings } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, setDoc } from 'firebase/firestore';
import { type Dispatch, type ReactNode, type SetStateAction, useContext, useState } from 'react';
import { BiSolidBookOpen, BiSolidContact, BiSolidCylinder, BiSolidGroup, BiSolidNotepad, BiSolidPurchaseTag } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { AuthContext } from '../../context/AuthContext';
import { db } from '../../firebase/firebase';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './PageVisibility.module.scss';

interface PageTableRowProps {
  checked: boolean;
  children: ReactNode;
  field: string;
  setSettings: Dispatch<SetStateAction<Settings>>;
}

export function PageVisibility() {
  const { settings, user } = useContext(AuthContext);

  const [settingsState, setSettingsState] = useState<Settings>(settings);

  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  return (
    <form
      className={classNames(
        styles.pageForm,
        adminCommon.card,
      )}
      onSubmit={async event => {
        event.preventDefault();

        try {
          await setDoc(doc(db, collections.settings, user.uid), settingsState);
          setFormMessage({ message: 'Settings successfully changed!', type: 'success' });
        } catch (error) {
          setFormMessage({ message: error.message, type: 'error' });
        }
      }}
    >
      <table className={adminCommon.tableAdmin}>
        <thead>
          <tr>
            <th>Page</th>
            <th>Hide?</th>
          </tr>
        </thead>
        <tbody>
          <PageTableRow
            checked={settingsState.hiddenPages.inventory}
            field="inventory"
            setSettings={setSettingsState}
          >
            <BiSolidCylinder />
            <div>Inventory</div>
          </PageTableRow>

          <PageTableRow
            checked={settingsState.hiddenPages.ledger}
            field="ledger"
            setSettings={setSettingsState}
          >
            <BiSolidBookOpen />
            <div>Ledger</div>
          </PageTableRow>

          <PageTableRow
            checked={settingsState.hiddenPages.orders}
            field="orders"
            setSettings={setSettingsState}
          >
            <BiSolidNotepad />
            <div>Orders</div>
          </PageTableRow>

          <PageTableRow
            checked={settingsState.hiddenPages.purchases}
            field="purchases"
            setSettings={setSettingsState}
          >
            <BiSolidPurchaseTag />
            <div>Purchases</div>
          </PageTableRow>

          <PageTableRow
            checked={settingsState.hiddenPages.staff}
            field="staff"
            setSettings={setSettingsState}
          >
            <BiSolidGroup />
            <div>Staff</div>
          </PageTableRow>

          <PageTableRow
            checked={settingsState.hiddenPages.clients}
            field="clients"
            setSettings={setSettingsState}
          >
            <BiSolidContact />
            <div>Clients</div>
          </PageTableRow>
        </tbody>
      </table>

      {formMessage.message !== '' &&
        <div
          className={classNames(
            adminModals.formMessage,
            formMessage.type === 'error' ? (
              adminModals.formMessageError
            ) : formMessage.type === 'success' && (
              adminModals.formMessageSuccess
            ),
          )}
        >
          {formMessage.message}
        </div>
      }

      <button
        className={styles.confirmButton}
      >
        Confirm
      </button>
    </form>
  );
}

function PageTableRow({
  checked,
  children,
  field,
  setSettings,
}: PageTableRowProps) {
  return (
    <tr>
      <td className={styles.navItemCell}>
        <div className={styles.navItemContainer}>
          <div className={styles.fakeNavItem}>
            {children}
          </div>
        </div>
      </td>
      <td className={adminCommon.tableButtonCell}>
        <div className={styles.checkboxContainer}>
          <input
            checked={checked}
            onChange={event => setSettings(prev => {
              const newSettings = structuredClone(prev);
              newSettings.hiddenPages[field] = event.target.checked;

              return newSettings;
            })}
            type="checkbox"
          />
        </div>
      </td>
    </tr>
  );
}

