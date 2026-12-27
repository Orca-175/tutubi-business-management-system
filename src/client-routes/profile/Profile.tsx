import type { Client, ClientData } from 'shared/interfaces/firestore-collections';

import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { type HTMLInputAutoCompleteAttribute, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { db } from '../../firebase/firebase';
import { useClientAuth } from '../../hooks/useClientAuth';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import { type SignInRedirectState } from '../authentication/SignInRequired';
import styles from './Profile.module.scss';

// Matches the security rules' limit
const MAX_LENGTH = 100;

type FieldName = keyof typeof EMPTY_FORM;
type FormValues = Record<FieldName, string>;

const EMPTY_FORM = {
  barangay: '',
  businessName: '',
  city: '',
  email: '',
  firstName: '',
  houseNumber: '',
  lastName: '',
  middleName: '',
  phone: '',
  region: '',
  street: '',
};

interface Field {
  autoComplete?: HTMLInputAutoCompleteAttribute;
  label: string;
  name: FieldName;
  type?: 'tel' | 'text';
}

// Grouped as they're shown. Every field is required.
const FIELD_GROUPS: { fields: Field[]; heading: string; }[] = [
  {
    fields: [
      { autoComplete: 'organization', label: 'Business name', name: 'businessName' },
    ],
    heading: 'Business',
  },
  {
    fields: [
      { autoComplete: 'given-name', label: 'First name', name: 'firstName' },
      { autoComplete: 'additional-name', label: 'Middle name', name: 'middleName' },
      { autoComplete: 'family-name', label: 'Last name', name: 'lastName' },
      { autoComplete: 'email', label: 'Email', name: 'email' },
      { autoComplete: 'tel', label: 'Phone number', name: 'phone', type: 'tel' },
    ],
    heading: 'Contact Person',
  },
  {
    fields: [
      { label: 'House or Building Bumber', name: 'houseNumber' },
      { label: 'Street', name: 'street' },
      { autoComplete: 'address-level3', label: 'Barangay', name: 'barangay' },
      { autoComplete: 'address-level2', label: 'City', name: 'city' },
      { autoComplete: 'address-level1', label: 'Region', name: 'region' },
    ],
    heading: 'Delivery Address',
  },
];

// Where customers create their business profile after signing up, and edit it
// later. A profile is needed to order, since orders copy its name and address.
export function Profile() {
  const { client, user } = useClientAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // SignInRequired waits for the profile to load before showing this page, so
  // the form can start from it
  const [values, setValues] = useState<FormValues>(() => clientToForm(client));
  const [message, setMessage] = useState<null | { isError: boolean; text: string; }>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Set when another page sent the customer here to fill in their profile
  // first, so they can be sent back after
  const redirectState = location.state as null | SignInRedirectState;
  const isCreating = client === null;

  async function save() {
    if (!user) {
      return;
    }

    const trimmedValues = trimValues(values);
    setValues(trimmedValues);

    // The browser checks for empty fields, but not ones with only spaces
    if (Object.entries(trimmedValues).some(([field, value]) => field !== 'email' && value === '')) {
      setMessage({ isError: true, text: 'Please fill in every field.' });
      return;
    }

    setMessage(null);
    setIsSaving(true);

    try {
      const clientRef = doc(db, collections.clients, user.uid);
      const clientFields = formToClientFields(trimmedValues);

      if (isCreating) {
        await setDoc(clientRef, {
          ...clientFields,
          avatarPath: '',
          createdAt: serverTimestamp(),
          email: user.email,
        });
      } else {
        await updateDoc(clientRef, clientFields);
      }

      if (redirectState?.from) {
        navigate(redirectState.from, { replace: true });
        return;
      }

      setMessage({ isError: false, text: 'Your profile has been saved.' });
    } catch (error) {
      console.error('Failed to save the profile:', error);
      setMessage({ isError: true, text: 'Couldn\'t save your profile. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className={styles.root}>
      <h1 className={clientCommon.pageHeading}>
        {isCreating ? 'Set Up Your Profile' : 'Profile'}
      </h1>

      {(isCreating || redirectState?.from) && (
        <p className={styles.notice}>
          {redirectState?.from
            ? 'Please complete your business profile to continue.'
            : 'Fill in your business details to start ordering. Orders are delivered to the address below.'}
        </p>
      )}

      <form
        className={styles.formCard}
        onSubmit={event => {
          event.preventDefault();
          save();
        }}
      >
        {FIELD_GROUPS.map(group => (
          <fieldset
            className={styles.fieldGroup}
            key={group.heading}
          >
            <legend className={styles.groupHeading}>{group.heading}</legend>

            <div className={styles.fields}>
              {group.fields.map(field => {
                const isEmail = field.name === 'email';

                return (
                  <label
                    className={styles.field}
                    key={field.name}
                  >
                    {field.label}
                    <input
                      autoComplete={field.autoComplete}
                      disabled={isEmail}
                      maxLength={MAX_LENGTH}
                      onChange={event => setValues(prev => ({ ...prev, [field.name]: event.target.value }))}
                      required
                      type={field.type ?? 'text'}
                      value={isEmail ? user?.email : values[field.name]}
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        {message && (
          <p
            className={message.isError ? styles.errorMessage : styles.successMessage}
            role={message.isError ? 'alert' : 'status'}
          >
            {message.text}
          </p>
        )}

        <div className={styles.buttonContainer}>
          <button
            className={styles.saveButton}
            disabled={isSaving}
            type="submit"
          >
            {isCreating ? 'Create Profile' : 'Save Changes'}
          </button>
        </div>
      </form>
    </section>
  );
}

function clientToForm(client: ClientData | null): FormValues {
  if (!client) {
    return EMPTY_FORM;
  }

  return {
    barangay: client.address.barangay,
    businessName: client.businessName,
    city: client.address.city,
    firstName: client.name.firstName,
    houseNumber: client.address.houseNumber,
    lastName: client.name.lastName,
    middleName: client.name.middleName,
    phone: client.phone,
    region: client.address.region,
    street: client.address.street,
  };
}

// The fields customers can change, in the shape the client document stores them
function formToClientFields(values: FormValues) {
  return {
    address: {
      barangay: values.barangay,
      city: values.city,
      houseNumber: values.houseNumber,
      region: values.region,
      street: values.street,
    },
    businessName: values.businessName,
    name: {
      firstName: values.firstName,
      lastName: values.lastName,
      middleName: values.middleName,
    },
    phone: values.phone,
  } satisfies Partial<Client>;
}

function trimValues(values: FormValues) {
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, value.trim()]),
  ) as FormValues;
}
