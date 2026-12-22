import type { Location } from 'react-router';

import { Navigate, Outlet, useLocation } from 'react-router';

import { useClientAuth } from '../../hooks/useClientAuth';

export const CLIENT_LOGIN_PATH = '/login';

// Put in the sign-in page's location state, so it can send the customer back
// with navigate(state?.from ?? '/') after they sign in
export type SignInRedirectState = { from: Location; };

// Guards client pages that need a signed-in customer. A profile isn't required,
// since customers fill it in any time after signing in.
export function SignInRequired() {
  const { isAdmin, isLoading, user } = useClientAuth();
  const location = useLocation();

  if (isLoading) {
    return null;
  } else if (!user) {
    const state: SignInRedirectState = { from: location };

    return <Navigate replace state={state} to={CLIENT_LOGIN_PATH} />;
  } else if (isAdmin) {
    // Staff accounts can't shop, so send them to their side of the app
    return <Navigate replace to="/admin" />;
  }

  return <Outlet />;
}
