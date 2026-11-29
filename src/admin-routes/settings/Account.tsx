import classNames from 'classnames';
import { EmailAuthProvider, reauthenticateWithCredential, updateEmail, updatePassword } from 'firebase/auth';
import { useContext, useState } from 'react';
import { BiSolidEnvelope, BiSolidKey } from 'react-icons/bi';

import type { FormMessage } from '../../interfaces/FormMessage';

import { AuthContext } from '../../context/AuthContext';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './Account.module.scss';
import settingsStyles from './Settings.module.scss';

export function Account() {
  const { user } = useContext(AuthContext);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState({
    confirmPassword: '',
    currentPassword: '',
    newPassword: '',
  });

  const [emailFormMessage, setEmailFormMessage] = useState<FormMessage>({
    message: '',
    type: '',
  });
  const [passwordFormMessage, setPasswordFormMessage] = useState<FormMessage>({
    message: '',
    type: '',
  });

  const missingFieldsError = new Error('Please fill in all missing fields.');

  return (
    <div className={settingsStyles.root}>
      <div>
        <h2>Email</h2>
        <hr />
      </div>

      <div className={adminCommon.card}>
        <form
          className={styles.form}
          onSubmit={async event => {
            event.preventDefault();

            try {
              if (email === '') {
                throw missingFieldsError;
              }

              if (email === user.email) {
                throw new Error('Email is the same as current email.');
              }

              await updateEmail(user, email);
              setEmailFormMessage({ message: 'Email changed successfully!', type: 'success' });
            } catch (error) {
              setEmailFormMessage({ message: error.message, type: 'error' });
            }
          }}
        >
          <div className={styles.formInputs}>
            <label className={adminModals.input}>
              Email
              <input
                className={styles.accountPageInput}
                onChange={event => setEmail(event.target.value)}
                type="text"
                value={email}
              />
            </label>
          </div>

          {emailFormMessage.message !== '' &&
            <div className={classNames(
              styles.formMessage,
              emailFormMessage.type === 'success' && adminModals.formMessageSuccess,
              emailFormMessage.type === 'error' && adminModals.formMessageError,
            )}>
              {emailFormMessage.message}
            </div>
          }

          <button className={styles.changeButton}>
            <BiSolidEnvelope />
            Change Email
          </button>
        </form>
      </div>

      <div>
        <h2>Password</h2>
        <hr />
      </div>

      <div className={adminCommon.card}>
        <form
          className={styles.form}
          onSubmit={async event => {
            event.preventDefault();

            try {
              for (const key in password) {
                if (password[key] === '') {
                  throw missingFieldsError;
                }
              }

              const credential = EmailAuthProvider.credential(
                user.email,
                password.currentPassword,
              );
              try {
                await reauthenticateWithCredential(user, credential);
              } catch (error) {
                if (error.code === 'auth/wrong-password') {
                  throw new Error('Current password is incorrect.', { cause: error });
                }

                throw new Error(error.message, { cause: error });
              }

              if (password.newPassword !== password.confirmPassword) {
                throw new Error('"New password" and "Confirm password" do not match.');
              }

              await updatePassword(user, password.newPassword);
              setPasswordFormMessage({
                message: 'Password changed successfully!',
                type: 'success',
              });
            } catch (error) {
              setPasswordFormMessage({ message: error.message, type: 'error' });
            }
          }}
        >
          <div className={styles.formInputs}>
            <label className={adminModals.input}>
              Current password
              <input
                className={styles.accountPageInput}
                onChange={event => setPassword({
                  ...password,
                  currentPassword: event.target.value,
                })}
                type="password"
                value={password.currentPassword}
              />
            </label>

            <label className={adminModals.input}>
              New password
              <input
                className={styles.accountPageInput}
                onChange={event => setPassword({
                  ...password,
                  newPassword: event.target.value,
                })}
                type="password"
                value={password.newPassword}
              />
            </label>

            <label className={adminModals.input}>
              Confirm new password
              <input
                className={styles.accountPageInput}
                onChange={event => setPassword({
                  ...password,
                  confirmPassword: event.target.value,
                })}
                type="password"
                value={password.confirmPassword}
              />
            </label>
          </div>

          {passwordFormMessage.message !== '' &&
            <div className={classNames(
              styles.formMessage,
              passwordFormMessage.type === 'success' && adminModals.formMessageSuccess,
              passwordFormMessage.type === 'error' && adminModals.formMessageError,
            )}>
              {passwordFormMessage.message}
            </div>
          }

          <button className={styles.changeButton}>
            <BiSolidKey />
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}

