import { BiSolidCart, BiSolidHome, BiSolidNotepad, BiSolidUser } from 'react-icons/bi';
import { Link, Outlet } from 'react-router';

import styles from './ClientLayout.module.scss';

export function ClientLayout() {
  return (
    <div className={styles.root}>
      <header>
        <div className={styles.headerBrand}>Barangka Meat Shop</div>
      </header>
      <hr className={styles.layoutDivider} />

      <nav className={styles.navHeader}>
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

