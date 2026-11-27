import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite';
import { emulatorFirebaseConfig, productionFirebaseConfig } from './firebase-config';

const useEmulators = import.meta.env.PUBLIC_FIREBASE_USE_EMULATORS === 'true';
const defaults = useEmulators ? emulatorFirebaseConfig : productionFirebaseConfig;
const config = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY || defaults.apiKey,
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN || defaults.authDomain,
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID || defaults.projectId,
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID || defaults.appId,
};

let client: { auth: Auth; db: Firestore } | null | undefined;

export function firebaseClient() {
  if (client !== undefined) return client;
  if (!Object.values(config).every(Boolean)) return client = null;
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099');
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return client = { auth, db };
}
