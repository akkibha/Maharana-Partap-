import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  facebookProvider,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { UserProfile } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  providerLabel: string | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithFacebook: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const providerLabel = user?.providerData?.[0]?.providerId === 'facebook.com'
    ? 'Facebook'
    : user?.providerData?.[0]?.providerId === 'google.com'
    ? 'Gmail'
    : null;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const bootstrapped =
        Boolean(nextUser.emailVerified) &&
        nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      try {
        if (nextUser.emailVerified) {
          const userRef = doc(db, 'users', nextUser.uid);
          const snap = await getDoc(userRef);

          if (!snap.exists()) {
            const newRole = bootstrapped ? 'admin' : 'user';
            const payload = {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || nextUser.email?.split('@')[0] || 'Mewar Warrior').slice(0, 100),
              email: (nextUser.email || 'warrior@mewar.game').slice(0, 160),
              photoURL: (nextUser.photoURL || '').slice(0, 500),
              role: newRole,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, payload);
            const refreshed = await getDoc(userRef);
            if (refreshed.exists()) {
              setProfile(refreshed.data() as UserProfile);
            }
          } else {
            setProfile(snap.data() as UserProfile);
          }

          let adminFlag = bootstrapped;
          if (!adminFlag) {
            const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
            adminFlag = adminSnap.exists();
          }
          setIsAdmin(adminFlag);
        } else {
          setIsAdmin(false);
        }
      } catch (err) {
        console.error('Auth profile sync error:', err);
        setIsAdmin(bootstrapped);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const handlePopupError = (err: unknown, providerName: 'Gmail' | 'Facebook') => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      setAuthError(null);
    } else if (code === 'auth/popup-blocked') {
      setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
    } else if (code === 'auth/operation-not-allowed') {
      setAuthError(
        `${providerName} sign-in is not enabled yet in Firebase Console. Open Authentication → Sign-in method, enable ${providerName}, and add your App ID & Secret.`,
      );
    } else if (code === 'auth/account-exists-with-different-credential') {
      setAuthError(
        'An account already exists with this email under another provider. Please sign in with Gmail first.',
      );
    } else if (code === 'auth/unauthorized-domain') {
      setAuthError(
        'This domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.',
      );
    } else {
      setAuthError(`Could not sign in with ${providerName} right now. Please try again.`);
      console.error(`${providerName} sign-in error:`, err);
    }
  };

  const signInWithGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      handlePopupError(err, 'Gmail');
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithFacebook = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, facebookProvider);
    } catch (err: unknown) {
      handlePopupError(err, 'Facebook');
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'auth/signOut');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        authReady,
        signingIn,
        providerLabel,
        authError,
        signInWithGoogle,
        signInWithFacebook,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
