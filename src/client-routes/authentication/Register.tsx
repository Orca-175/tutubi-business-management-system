import { FirebaseError } from 'firebase/app';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';

import { auth } from '../../firebase/firebase';
import { useClientAuth } from '../../hooks/useClientAuth';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import styles from './authentication.module.scss';
import { CLIENT_LOGIN_PATH, type SignInRedirectState } from './SignInRequired';

// Firebase Auth's own minimum
const MIN_PASSWORD_LENGTH = 6;

export function Register() {
  const { isLoading, user } = useClientAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Where SignInRequired sent the customer from, if anywhere
  const redirectState = location.state as null | SignInRedirectState;

  // Signed-in users don't need to register. This also sends the customer on
  // once their new account signs them in.
  if (!isLoading && user) {
    return <Navigate replace to={redirectState?.from ?? '/'} />;
  }

  async function register() {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Use a password with at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    } else if (password !== confirmPassword) {
      setErrorMessage('The passwords don\'t match.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      // Signs the new customer in. Their profile is filled in later.
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.root}>
      <div className={clientCommon.pageHeading}>Register</div>

      <div className={styles.formCard}>
        <form
          className={styles.authForm}
          onSubmit={event => {
            event.preventDefault();
            register();
          }}
        >
          <label className={styles.authInput}>
            Email
            <input
              autoComplete="email"
              onChange={event => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>

          <label className={styles.authInput}>
            Password
            <input
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              onChange={event => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>

          <label className={styles.authInput}>
            Confirm password
            <input
              autoComplete="new-password"
              onChange={event => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>

          {errorMessage && (
            <p
              className={styles.errorMessage}
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <div className={styles.linkContainer}>
            <Link
              className={styles.link}
              state={redirectState}
              to={CLIENT_LOGIN_PATH}
            >
              Already have an account?
            </Link>
          </div>

          <div className={styles.buttonContainer}>
            <button
              className={styles.authButton}
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Registering...' : 'Register'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/network-request-failed':
        return 'Couldn\'t connect. Check your internet connection and try again.';
      case 'auth/weak-password':
        return `Use a password with at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
  }

  console.error('Failed to register:', error);
  return 'Something went wrong. Please try again.';
}
