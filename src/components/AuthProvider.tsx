import type { Employee, EmployeeData, Role, RoleData, Settings } from 'shared/interfaces/firestore-collections';

import { getIdTokenResult, onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { AuthContext } from '../context/AuthContext';
import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { auth, db } from '../firebase/firebase';

export function AuthProvider() {
  const [user, setUser] = useState<null | User>(auth.currentUser);
  const [roleData, setRoleData] = useState<RoleData>();
  const [employeeData, setEmployeeData] = useState<EmployeeData>();
  const [settings, setSettings] = useState<Settings>();
  const [isSuperuser, setIsSuperuser] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function getAdminUserData(user: User) {
      if (!user) {
        setEmployeeData(null);
        setIsLoading(false);
        return;
      }

      const getAdminUserClaims = async (user: User) => {
        type AdminUserClaims = { admin?: boolean; isSuperuser?: boolean; };

        return (await getIdTokenResult(user, true)).claims as AdminUserClaims;
      };

      const adminUserClaims = await getAdminUserClaims(user);
      if (adminUserClaims.isSuperuser) {
        setIsSuperuser(true);
        setIsLoading(false);

        return;
      }
      setIsSuperuser(false);

      // Customers don't have an employee doc and aren't allowed to read the
      // collection, so there's nothing else to load
      if (!adminUserClaims.admin) {
        setEmployeeData(undefined);
        setRoleData(undefined);
        setIsLoading(false);

        return;
      }

      const employeeDocSnap = await getDoc(
        doc(db, collections.employees, user.uid)
          .withConverter(getCollectionConverter<Employee>(),
      ));

      if (employeeDocSnap.exists()) {
        const employeeData = { ...employeeDocSnap.data(), docId: employeeDocSnap.id };

        const roleDocSnap = await getDoc(
          doc(db, collections.roles, employeeData.role.docId)
            .withConverter(getCollectionConverter<Role>()),
        );
        const roleData = { ...roleDocSnap.data(), docId: roleDocSnap.id };

        setEmployeeData(employeeData);
        setRoleData(roleData);
      }

      setIsLoading(false);
    }


    return onAuthStateChanged(auth, (user) => {
      setUser(user);
      getAdminUserData(user);
    });
  }, []);

  useEffect(() => {
    if (!user || !isSuperuser) {
      return;
    }

    const defaultSettings: Settings = {
      hiddenPages: {
        clients: false,
        inventory: false,
        ledger: false,
        orders: false,
        purchases: false,
        staff: false,
      },
    };

    const settingsRef = doc(db, collections.settings, user.uid);

    return onSnapshot(settingsRef, docSnap => {
      if (docSnap.exists()) {
        setSettings({ ...defaultSettings, ...docSnap.data() });
      } else {
        setDoc(settingsRef, defaultSettings);
        setSettings(defaultSettings);
      }
    });
  }, [user, isSuperuser]);

  if (isLoading || (isSuperuser && !settings)) {
    return null;
  } else if (!user) {
    // TODO: Make login required page to replace this redirect
    return <Navigate to={'/'} />;
  }

  return (
    <AuthContext value={{
      employeeData: employeeData,
      isLoading: isLoading,
      isSuperuser: isSuperuser,
      roleData: roleData,
      settings: settings,
      user: user,
    }}>
      <Outlet />
    </AuthContext>
  );
}

