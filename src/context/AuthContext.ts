import type { User } from 'firebase/auth';
import type { EmployeeData, RoleData, Settings } from 'shared/interfaces/firestore-collections';

import { createContext } from 'react';

type AuthContext = null | {
  employeeData?: EmployeeData; // Superusers don't have an employee doc
  isLoading: boolean;
  isSuperuser: boolean;
  roleData?: RoleData; // Superusers don't need a role
  settings?: Settings; // Nullable because only superusers have settings for now
  user?: User;
};

export const AuthContext = createContext<AuthContext>(null);

