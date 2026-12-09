import classNames from 'classnames';
import { signOut } from 'firebase/auth';
import { type ReactNode, useContext, useState } from 'react';
import {
  BiLogOut,
  BiMenu,
  BiSolidBookOpen,
  BiSolidCog,
  BiSolidContact,
  BiSolidCylinder,
  BiSolidGroup,
  BiSolidHome,
  BiSolidNotepad,
  BiSolidPurchaseTag,
} from 'react-icons/bi';
import { Link, Outlet, useLocation } from 'react-router';

import { adminPageNames } from '../../constants/adminPageNames';
import { adminPaths } from '../../constants/route-paths/adminPaths';
import { AuthContext } from '../../context/AuthContext';
import { auth } from '../../firebase/firebase';
import styles from './AdminLayout.module.scss';

interface NavItemProps {
  children: ReactNode;
  pageName: string;
}

export function AdminLayout() {
  const [sidebarShown, setSidebarShown] = useState(false);
  const { isSuperuser, roleData } = useContext(AuthContext);

  const location = useLocation();
  const currentPageEntry = Object.entries(adminPaths).find(([_, path]) => path == location.pathname);
  let currentPageHeading = currentPageEntry ? currentPageEntry[0] : '';
  const currentPageName = currentPageEntry && currentPageEntry[1].split('/').at(-1);

  let pageContent: ReactNode;
  if (
    (roleData?.pagePermissions[currentPageName]?.read || isSuperuser) ||

    // Settings page should be available to everyone
    currentPageName === adminPageNames.settings
  ) {
    pageContent = <Outlet />;
  } else {
    currentPageHeading = 'Access Denied';
    pageContent = 'You do not have permission to access this page.';
  }

  return (
    <div className={styles.root}>
      {sidebarShown &&
        <div
          className={styles.sidebarBackground}
          onClick={() => setSidebarShown(prev => !prev)}
        ></div>
      }

      <nav
        className={classNames(
          styles.sidebar,
          sidebarShown && styles.sidebarShown,
        )}
      >
        <h1 className={styles.brand}>Tutubi</h1>

        <ul>
          <li>
            <Link to={adminPaths.Home}>
              <BiSolidHome />
              <div>Home</div>
            </Link>
          </li>
          <NavItem
            pageName={adminPageNames.inventory}
          >
            <li>
              <Link to={adminPaths.Inventory}>
                <BiSolidCylinder />
                <div>Inventory</div>
              </Link>
            </li>
          </NavItem>

          <NavItem
            pageName={adminPageNames.ledger}
          >
            <li>
              <Link to={adminPaths.Ledger}>
                <BiSolidBookOpen />
                <div>Ledger</div>
              </Link>
            </li>
          </NavItem>

          <NavItem
            pageName={adminPageNames.orders}
          >
            <li>
              <Link to={adminPaths.Orders}>
                <BiSolidNotepad />
                <div>Orders</div>
              </Link>
            </li>
          </NavItem>

          <NavItem
            pageName={adminPageNames.purchases}
          >
            <li>
              <Link to={adminPaths.Purchases}>
                <BiSolidPurchaseTag />
                <div>Purchases</div>
              </Link>
            </li>
          </NavItem>

          <NavItem
            pageName={adminPageNames.staff}
          >
            <li>
              <Link to={adminPaths.Staff}>
                <BiSolidGroup />
                <div>Staff</div>
              </Link>
            </li>
          </NavItem>

          <NavItem
            pageName={adminPageNames.clients}
          >
            <li>
              <Link to="/">
                <BiSolidContact />
                <div>Clients</div>
              </Link>
            </li>
          </NavItem>

          <li className={styles.bottomNavItems}>
            <ul>
              <li>
                <Link to={adminPaths.Settings}>
                  <BiSolidCog />
                  Settings
                </Link>
              </li>
              <li>
                <button
                  className={styles.logoutButton}
                  onClick={(event) => {
                    event.preventDefault();
                    signOut(auth);
                  }}
                >
                  <BiLogOut />
                  <div>Logout</div>
                </button>
              </li>
            </ul>
          </li>
        </ul>
      </nav>

      <div className={styles.mainContainer}>
        <main>
          <div className={styles.pageHeading}>
            <div>
              <button
                className={styles.menuButton}
                onClick={() => setSidebarShown(prev => !prev)}
              >
                <BiMenu />
              </button>
            </div>

            <h1>{currentPageHeading}</h1>
          </div>
          {
            // currentRoute = path.split('/').at(-1);
            // If roleData.pagePermissions[currentRoute].read is false, show accessed denied page.
          }
          {pageContent}
        </main>
      </div>
    </div>
  );
}

function NavItem({ children, pageName }: NavItemProps) {
  const { isSuperuser, roleData, settings } = useContext(AuthContext);

  if (!isSuperuser) {
    return roleData.pagePermissions[pageName]?.read && children ;
  }

  if (settings.hiddenPages[pageName]) {
    return;
  }

  return children;
}

