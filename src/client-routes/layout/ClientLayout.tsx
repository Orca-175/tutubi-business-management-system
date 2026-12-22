import { BiMenu, BiSolidCart, BiSolidHome, BiSolidNotepad, BiSolidUser } from 'react-icons/bi';
import { Link, Outlet } from 'react-router';

import styles from './ClientLayout.module.scss';
import { useState } from 'react';
import classNames from 'classnames';

export function ClientLayout() {
  const [sidebarShown, setSidebarShown] = useState(false);

  return (
    <div className={styles.root}>
      {sidebarShown &&
        <div
          className={styles.sidebarBackground}
          onClick={() => setSidebarShown(prev => !prev)}
        ></div>
      }

      <header>
        <div className={styles.headerBrand}>Barangka Meat Shop</div>

        <button
          className={styles.menuButton}
          onClick={() => setSidebarShown(prev => !prev)}
        >
          <BiMenu />
        </button>
      </header>

      <nav className={classNames(
        styles.navHeader,
        sidebarShown && styles.shown,
      )}>
        <div className={styles.navBrand}>Barangka Meat Shop</div>

        <ul>
          <li>
            <Link
              to="/"
            >
              <BiSolidHome />
              Home
            </Link>
          </li>
          <li>
            <Link
              to="/my-orders"
            >
              <BiSolidNotepad />
              My Orders
            </Link>
          </li>
          <li>
            <Link
              to="/cart"
            >
              <BiSolidCart />
              Cart
            </Link>
          </li>
          <li>
            <Link
              to="/profile"
            >
              <BiSolidUser />
              Profile
            </Link>
          </li>
        </ul>
      </nav>

      <div className={styles.outlet}>
        <Outlet />
      </div>

      <footer>
        <div className={styles.footerBrand}>
          Barangka Meat Shop
        </div>

        <div>
          <nav className={styles.navFooter}>
            <ul>
              <li>
                <Link
                  to="/"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/my-orders"
                >
                  My Orders
                </Link>
              </li>
              <li>
                <Link
                  to="/cart"
                >
                  Cart
                </Link>
              </li>
              <li>
                <Link
                  to="/profile"
                >
                  Profile
                </Link>
              </li>

              <li className={styles.adminLink}>
                <Link
                  to="/admin/login"
                >
                  Admin
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}

