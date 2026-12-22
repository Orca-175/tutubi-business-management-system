import classNames from 'classnames';
import { signOut } from 'firebase/auth';
import { useState } from 'react';
import { BiMenu, BiSolidCart, BiSolidHome, BiSolidLogIn, BiSolidLogOut, BiSolidNotepad, BiSolidUser, BiSolidUserRectangle } from 'react-icons/bi';
import { Link, Outlet, useNavigate } from 'react-router';

import { auth } from '../../firebase/firebase';
import { useClientAuth } from '../../hooks/useClientAuth';
import styles from './ClientLayout.module.scss';

export function ClientLayout() {
  const [sidebarShown, setSidebarShown] = useState(false);
  const { isLoading, user } = useClientAuth();
  const navigate = useNavigate();

  async function logOut() {
    setSidebarShown(false);

    try {
      await signOut(auth);
      // Go home, since pages that need sign-in would send them to the login page
      navigate('/');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  }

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
          <li className={styles.profileButton}>
            <Link
              to="/profile"
            >
              <BiSolidUser />
              Profile
            </Link>
          </li>
          {/* Nothing until the auth state is known, so the wrong items don't flash */}
          {!isLoading && (user
            ? (
              <li>
                <button
                  className={styles.logoutButton}
                  onClick={logOut}
                >
                  <BiSolidLogOut />
                  Logout
                </button>
              </li>
            )
            : (
              <>
                <li>
                  <Link
                    to="/register"
                  >
                    <BiSolidUserRectangle />
                    Register
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                  >
                    <BiSolidLogIn />
                    Login
                  </Link>
                </li>
              </>
            ))}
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

              {!isLoading && !user && (
                <>
                  <li>
                    <Link
                      to="/login"
                    >
                      Login
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                    >
                      Register
                    </Link>
                  </li>
                </>
              )}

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

