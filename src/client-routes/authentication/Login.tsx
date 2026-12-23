import { FirebaseError } from 'firebase/app';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';

import { auth } from '../../firebase/firebase';
import { useClientAuth } from '../../hooks/useClientAuth';
import clientCommon from '../../styles/common-styles/ClientCommon.module.scss';
import styles from './authentication.module.scss';
import { type SignInRedirectState } from './SignInRequired';

export function Login() {
  const { isLoading, user } = useClientAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Where SignInRequired sent the customer from, if anywhere
  const redirectState = location.state as null | SignInRedirectState;

  // Signed-in users don't need to log in. This also sends the customer on once
  // they've signed in.
  if (!isLoading && user) {
    return <Navigate replace to={redirectState?.from ?? '/'} />;
  }

  async function logIn() {
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.root}>
      <div className={clientCommon.pageHeading}>Login</div>

      <div className={styles.formCard}>
        <form
          className={styles.authForm}
          onSubmit={event => {
            event.preventDefault();
            logIn();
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
              autoComplete="current-password"
              onChange={event => setPassword(event.target.value)}
              required
              type="password"
              value={password}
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
              to="/register"
            >
              Don't have an account?
            </Link>
          </div>

          <div className={styles.buttonContainer}>
            <button
              className={styles.authButton}
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Logging in...' : 'Login'}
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
      // Projects with email enumeration protection (the default) only return
      // invalid-credential. The emulator and older projects return the other two.
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return 'The email or password is incorrect.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/network-request-failed':
        return 'Couldn\'t connect. Check your internet connection and try again.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Please wait a while and try again.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
    }
  }

  console.error('Failed to log in:', error);
  return 'Something went wrong. Please try again.';
}
