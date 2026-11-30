import type { Employee, EmployeeData, RoleData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { type Dispatch, type SetStateAction, useContext, useEffect, useState } from 'react';
import { BiSolidEdit } from 'react-icons/bi';
import { fullNameToString } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { AuthContext } from '../../context/AuthContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './Profile.module.scss';

interface EditProfileProps {
  employeeData: EmployeeData;
  setEmployeeData: Dispatch<SetStateAction<EmployeeData>>;
  setIsEditMode: Dispatch<SetStateAction<boolean>>;
}

interface ViewProfileProps {
  employeeDocId: string;
  roleData: RoleData;
  setIsEditMode: Dispatch<SetStateAction<boolean>>;
}

export function Profile() {
  const { employeeData, roleData, user } = useContext(AuthContext);

  const [employeeDataState, setEmployeeDataState] = useState(employeeData);
  const [isEditMode, setIsEditMode] = useState(false);

  return isEditMode ? (
    <EditProfile
      employeeData={employeeDataState}
      setEmployeeData={setEmployeeDataState}
      setIsEditMode={setIsEditMode}
    />
  ) : (
    <ViewProfile
      employeeDocId={employeeData.docId}
      roleData={roleData}
      setIsEditMode={setIsEditMode}
    />
  );
}

function EditProfile({
  employeeData,
  setEmployeeData,
  setIsEditMode,
}: EditProfileProps) {
  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const handleChange = <K extends keyof EmployeeData>(field: K, value: EmployeeData[K]) => {
    setEmployeeData(prev => {
      const newEmployee = structuredClone(prev);

      newEmployee[field] = value;

      return newEmployee;
    });
  };

  return (
    <>
      <form
        onSubmit={async event => {
          event.preventDefault();

          const newEmployee = structuredClone(employeeData);
          delete newEmployee.docId;

          try {
            await setDoc(
              doc(db, collections.employees, employeeData.docId)
                .withConverter(getCollectionConverter<Employee>()),
              newEmployee,
            );
            setFormMessage({ message: 'Profile updated!', type: 'success' });
          } catch (error) {
            setFormMessage({ message: error.message, type: 'error' });
          }
        }}
      >
        <div className={styles.nameSection}>
          <label className={adminModals.input}>
            First name
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('fullName', { ...employeeData.fullName, firstName: value });
              }}
              type="text"
              value={employeeData.fullName.firstName}
            />
          </label>

          <label className={adminModals.input}>
            Middle name
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('fullName', { ...employeeData.fullName, middleName: value });
              }}
              type="text"
              value={employeeData.fullName.middleName}
            />
          </label>

          <label className={adminModals.input}>
            Last name
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('fullName', { ...employeeData.fullName, lastName: value });
              }}
              type="text"
              value={employeeData.fullName.lastName}
            />
          </label>

          <div className={styles.editButtonContainer}>
            <button
              className={styles.editButtonActive}
              onClick={event => {
                event.preventDefault();

                setIsEditMode(prev => !prev);
              }}
            >
              <BiSolidEdit />
            </button>
          </div>
        </div>

        <hr className={styles.sectionDivider} />

        <div className={styles.profileSection}>
          <label className={adminModals.input}>
            Street
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('address', { ...employeeData.address, street: value });
              }}
              type="text"
              value={employeeData.address.street}
            />
          </label>

          <label className={adminModals.input}>
            House no.
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('address', { ...employeeData.address, houseNumber: value });
              }}
              type="text"
              value={employeeData.address.houseNumber}
            />
          </label>

          <label className={adminModals.input}>
            Barangay
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('address', { ...employeeData.address, barangay: value });
              }}
              type="text"
              value={employeeData.address.barangay}
            />
          </label>

          <label className={adminModals.input}>
            City
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('address', { ...employeeData.address, city: value });
              }}
              type="text"
              value={employeeData.address.city}
            />
          </label>

          <label className={adminModals.input}>
            Region
            <input
              onChange={event => {
                const value = event.target.value;

                handleChange('address', { ...employeeData.address, region: value });
              }}
              type="text"
              value={employeeData.address.region}
            />
          </label>
        </div>

        <hr className={styles.sectionDivider} />

        <div className={styles.profileSection}>
          <label className={adminModals.input}>
            Email
            <input
              className={styles.contactInput}
              disabled
              type="text"
              value={employeeData.email}
            />
          </label>

          <label className={adminModals.input}>
            Phone
            <input
              className={styles.contactInput}
              onChange={event => {
                const value = event.target.value;

                handleChange('phone', value);
              }}
              type="text"
              value={employeeData.phone}
            />
          </label>
        </div>

        {formMessage.message !== '' &&
          <div
            className={classNames(
              adminModals.formMessage,
              formMessage.type === 'error' ? (
                adminModals.formMessageError
              ) : formMessage.type === 'success' && (
                adminModals.formMessageSuccess
              ),
            )}
          >
            {formMessage.message}
          </div>
        }

        <div className={styles.submitButtonContainer}>
          <button
            className={styles.submitButton}
          >
            Submit
          </button>
        </div>
      </form>
    </>
  );
}

function ViewProfile({
  employeeDocId,
  roleData,
  setIsEditMode,
}: ViewProfileProps) {
  const [employeeData, setEmployeeData] = useState<EmployeeData>({
    address: { barangay: '', city: '', houseNumber: '', region: '', street: '' },
    createdAt: Timestamp.now(),
    docId: '',
    email: '',
    fullName: { firstName: '', lastName: '', middleName: '' },
    phone: '',
    role: { docId: '', name: '' },
  });
  const [isLoading, setIsLoading] = useState(true);

  const fullName = fullNameToString(employeeData.fullName);

  useEffect(() => {
    async function getEmployeeData() {
      const docSnap = await getDoc(
        doc(db, collections.employees, employeeDocId)
          .withConverter(getCollectionConverter<Employee>()),
      );

      const data = { ...docSnap.data(), docId: docSnap.id };

      setEmployeeData(data);
      setIsLoading(false);
    }

    getEmployeeData();
  }, [employeeDocId]);

  if (isLoading) {
    return null;
  }

  return (
    <>
      <div className={styles.nameSection}>
        <h2>{!fullName ? 'Name not set' : fullName}</h2>
        <span>{roleData.name}</span>

        <div className={styles.editButtonContainer}>
          <button
            className={styles.editButton}
            onClick={() => setIsEditMode(prev => !prev)}
          >
            <BiSolidEdit />
          </button>
        </div>
      </div>

      <hr className={styles.sectionDivider} />

      <div className={styles.profileSection}>
        <div>
          <div>Street:</div>
          <div>{employeeData.address.street}</div>
        </div>
        <div>
          <div>House no.:</div>
          <div> {employeeData.address.houseNumber}</div>
        </div>
        <div>
          <div>Barangay:</div>
          <div>{employeeData.address.barangay}</div>
        </div>
        <div>
          <div>City:</div>
          <div>{employeeData.address.city}</div>
        </div>
        <div>
          <div>Region:</div>
          <div>{employeeData.address.region}</div>
        </div>
      </div>

      <hr className={styles.sectionDivider} />

      <div className={styles.profileSection}>
        <div>
          <div>Email:</div>
          <div>{employeeData.email}</div>
        </div>
        <div>
          <div>Phone:</div>
          <div>{employeeData.phone}</div>
        </div>
      </div>
    </>
  );
}

