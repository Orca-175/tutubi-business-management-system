import type { User } from 'firebase/auth';
import type { ClientData } from 'shared/interfaces/firestore-collections';

import { createContext } from 'react';

type ClientAuthContext = null | {
  // The customer's profile. Null until they fill it in, and always null for
  // staff accounts.
  client: ClientData | null;
  // Whether the signed-in account is a staff account. Firebase Auth has one
  // session per browser, so staff signed in to the admin side show up here too.
  isAdmin: boolean;
  // True until the auth state is known and, for a customer, their profile has
  // loaded once
  isLoading: boolean;
  user: null | User;
};

export const ClientAuthContext = createContext<ClientAuthContext>(null);
