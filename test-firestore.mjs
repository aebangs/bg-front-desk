import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

try {
  const snap = await getDoc(doc(db, 'test', 'connection'));
  console.log('getDoc success:', snap.exists());
} catch (err) {
  console.error('getDoc error:', err.code, err.message);
}
