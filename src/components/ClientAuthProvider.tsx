import type { Client, ClientData } from 'shared/interfaces/firestore-collections';

import { getIdTokenResult, onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { ClientAuthContext } from '../context/ClientAuthContext';
import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { auth, db } from '../firebase/firebase';

type AuthState = { isAdmin: boolean; user: null | User; };
// Keyed by uid so a profile from a previous account is never shown
type ClientState = { client: ClientData | null; uid: string; };

// Provides the signed-in customer to the client pages. It never redirects or
// blocks rendering, so public pages like the homepage show right away. Pages
// that need a signed-in customer go under SignInRequired.
export function ClientAuthProvider() {
  const [authState, setAuthState] = useState<AuthState>();
  const [clientState, setClientState] = useState<ClientState>();

  useEffect(() => {
    return onAuthStateChanged(auth, async user => {
      if (!user) {
        setAuthState({ isAdmin: false, user: null });
        return;
      }

      const { claims } = await getIdTokenResult(user);

      // The user may have changed while the claims were loading
      if (auth.currentUser?.uid !== user.uid) {
        return;
      }

      setAuthState({ isAdmin: claims.admin === true, user });
    });
  }, []);

  // Only customers have a profile to load
  const customerUid = authState?.user && !authState.isAdmin ? authState.user.uid : null;

  useEffect(() => {
    if (!customerUid) {
      return;
    }

    const clientRef = doc(db, collections.clients, customerUid)
      .withConverter(getCollectionConverter<Client>());

    return onSnapshot(
      clientRef,
      docSnap => {
        setClientState({
          client: docSnap.exists() ? { ...docSnap.data(), docId: docSnap.id } : null,
          uid: customerUid,
        });
      },
      error => {
        console.error('Failed to load the client profile:', error);
        setClientState({ client: null, uid: customerUid });
      },
    );
  }, [customerUid]);

  const isClientLoaded = customerUid === null || clientState?.uid === customerUid;
  const client = customerUid !== null && isClientLoaded ? clientState?.client ?? null : null;

  return (
    <ClientAuthContext value={{
      client,
      isAdmin: authState?.isAdmin ?? false,
      isLoading: !authState || !isClientLoaded,
      user: authState?.user ?? null,
    }}>
      <Outlet />
    </ClientAuthContext>
  );
}
