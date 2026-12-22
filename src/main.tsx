/* eslint-disable perfectionist/sort-objects */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/global.scss';
import './styles/index.scss';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { AdminLogin } from './admin-routes/authentication/AdminLogin';
import { AdminRequired } from './admin-routes/authentication/AdminRequired';
import { AdminHome } from './admin-routes/home/Home';
import { Inventory } from './admin-routes/inventory/Inventory';
import { AdminLayout } from './admin-routes/layout/AdminLayout';
import { Ledger } from './admin-routes/ledger/Ledger';
import { Orders } from './admin-routes/orders/Orders';
import { Purchases } from './admin-routes/purchases/Purchases';
import { AdminSettings } from './admin-routes/settings/AdminSettings';
import { Staff } from './admin-routes/staff/Staff';
import { Login } from './client-routes/authentication/Login';
import { Register } from './client-routes/authentication/Register';
import { SignInRequired } from './client-routes/authentication/SignInRequired';
import { Cart } from './client-routes/cart/Cart';
import { Home } from './client-routes/home/Home';
import { ClientLayout } from './client-routes/layout/ClientLayout';
import { MyOrders } from './client-routes/my-orders/MyOrders';
import { Profile } from './client-routes/profile/Profile';
import { AuthProvider } from './components/AuthProvider';
import { ClientAuthProvider } from './components/ClientAuthProvider';

const router = createBrowserRouter([
  {
  Component: AuthProvider,
  children: [
    {
      // Admin routes
      Component: AdminRequired,
      children: [
        {
          Component: AdminLayout,
          children: [
            {
              path: '/admin',
              Component: AdminHome,
            },
            {
              path: '/admin/inventory',
              Component: Inventory,
            },
            {
              path: '/admin/ledger',
              Component: Ledger,
            },
            {
              path: '/admin/orders',
              Component: Orders,
            },
            {
              path: '/admin/purchases',
              Component: Purchases,
            },
            {
              path: '/admin/staff',
              Component: Staff,
            },
            {
              path: '/admin/settings',
              Component: AdminSettings,
            },
          ],
        },
      ],
    },
  ],
  },

  // Client routes
  {
    Component: ClientAuthProvider,
    children: [
      {
        Component: ClientLayout,
        children: [
          {
            path: '/',
            Component: Home,
          },
          {
            path: '/login',
            Component: Login,
          },
          {
            path: '/register',
            Component: Register,
          },
          {
            // Pages that need a signed-in customer
            Component: SignInRequired,
            children: [
              {
                path: '/my-orders',
                Component: MyOrders,
              },
              {
                path: '/cart',
                Component: Cart,
              },
              {
                path: '/profile',
                Component: Profile,
              },
            ],
          },
        ],
      },
    ],
  },

  // Auth routes
  {
    path: '/admin/login',
    Component: AdminLogin,
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
