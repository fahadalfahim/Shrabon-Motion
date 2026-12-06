'use client';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBrKwm-xiryImWG8JSu4KLPTXUe-ROihZU',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'flatos-aa660.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'flatos-aa660',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'flatos-aa660.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '379950869249',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:379950869249:web:c2458e29eb06b371238900',
};

async function getFirebaseAuthInstance() {
  const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return { auth, provider };
}

export async function signInWithAdminGoogle(): Promise<{
  idToken?: string;
  redirected?: boolean;
}> {
  const [{ signInWithPopup, signInWithRedirect }, { auth, provider }] = await Promise.all([
    import('firebase/auth'),
    getFirebaseAuthInstance(),
  ]);

  try {
    const credential = await signInWithPopup(auth, provider);
    const idToken = await credential.user.getIdToken(true);
    return { idToken };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return { redirected: true };
    }
    throw err;
  }
}

export async function consumeAdminGoogleRedirect(): Promise<string | null> {
  const [{ getRedirectResult }, { auth }] = await Promise.all([
    import('firebase/auth'),
    getFirebaseAuthInstance(),
  ]);
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  return await result.user.getIdToken(true);
}
