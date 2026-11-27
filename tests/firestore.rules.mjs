import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore';

let env;
const profile = () => ({ displayName: 'Sample Founder', city: '', country: '', building: '', updatedAt: serverTimestamp() });
const contribution = () => ({
  title: 'A community idea', authorUid: 'author', authorName: 'Sample Founder',
  status: 'pending', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});
const fields = {
  posts: { category: 'Founding', body: 'A founder journal.', excerpt: 'A short introduction.' },
  meetups: {
    city: 'Kolkata', country: 'India', region: 'Asia Pacific', lat: 22.57, lng: 88.36,
    date: Timestamp.fromDate(new Date('2030-01-01T09:00:00Z')), format: 'Coffee', description: 'Open founder roundtable.',
  },
  ideas: { stage: 'Exploring', description: 'A founder community initiative.' },
};
const decision = (status, reviewNote = '') => ({ status, reviewNote, reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-founder-monk',
    firestore: { rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
beforeEach(async () => { await env.clearFirestore(); });
after(async () => { await env?.cleanup(); });

async function authorDb() {
  const db = env.authenticatedContext('author').firestore();
  await assertSucceeds(setDoc(doc(db, 'profiles', 'author'), profile()));
  return db;
}

test('profiles are private and an account cannot grant itself admin access', async () => {
  const author = await authorDb();
  const other = env.authenticatedContext('other').firestore();
  await assertSucceeds(getDoc(doc(author, 'profiles', 'author')));
  await assertFails(getDoc(doc(other, 'profiles', 'author')));
  await assertFails(setDoc(doc(other, 'profiles', 'author'), profile()));
  await assertFails(setDoc(doc(author, 'admins', 'author'), {}));
});

for (const [kind, specific] of Object.entries(fields)) {
  test(`${kind}: authors own pending work; the public only sees approved work`, async () => {
    const author = await authorDb();
    const publicDb = env.unauthenticatedContext().firestore();
    const other = env.authenticatedContext('other').firestore();
    const admin = env.authenticatedContext('lead', { email: 'foundermonk@gmail.com', email_verified: true }).firestore();
    const entry = doc(author, kind, 'item');
    const data = () => ({ ...contribution(), ...specific });
    await assertFails(setDoc(doc(publicDb, kind, 'anonymous'), data()));
    await assertFails(setDoc(entry, { ...data(), authorUid: 'other' }));
    await assertFails(setDoc(entry, { ...data(), authorName: 'Somebody else' }));
    await assertFails(setDoc(entry, { ...data(), status: 'approved' }));
    await assertFails(setDoc(entry, { ...data(), title: 'x'.repeat(141) }));
    await assertFails(setDoc(entry, { ...data(), privateUnvalidatedField: 'no' }));
    await assertSucceeds(setDoc(entry, data()));
    await assertSucceeds(getDocs(query(collection(author, kind), where('authorUid', '==', 'author'))));
    await assertFails(getDoc(doc(publicDb, kind, 'item')));
    await assertFails(getDoc(doc(other, kind, 'item')));
    await assertFails(getDocs(collection(publicDb, kind)));
    await assertSucceeds(updateDoc(entry, { title: 'Edited before review', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(entry, decision('approved')));
    await assertFails(updateDoc(doc(admin, kind, 'item'), { ...decision('approved'), title: 'Not the submitted title' }));
    await assertSucceeds(updateDoc(doc(admin, kind, 'item'), decision('approved')));
    await assertSucceeds(getDoc(doc(publicDb, kind, 'item')));
    await assertSucceeds(getDocs(query(collection(publicDb, kind), where('status', '==', 'approved'))));
    await assertFails(updateDoc(entry, { title: 'Too late', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(entry));
    const withdrawn = doc(author, kind, 'withdrawn');
    await assertSucceeds(setDoc(withdrawn, data()));
    await assertSucceeds(deleteDoc(withdrawn));
  });
}

test('only a verified owner email or an enrolled admin can moderate; rejected items stay private', async () => {
  const author = await authorDb();
  await assertSucceeds(setDoc(doc(author, 'posts', 'draft'), { ...contribution(), ...fields.posts }));
  const unverified = env.authenticatedContext('unverified', { email: 'foundermonk@gmail.com', email_verified: false }).firestore();
  const regular = env.authenticatedContext('regular', { email: 'someone@example.com', email_verified: true }).firestore();
  for (const db of [unverified, regular]) {
    await assertFails(getDocs(query(collection(db, 'posts'), where('status', '==', 'pending'))));
    await assertFails(updateDoc(doc(db, 'posts', 'draft'), decision('rejected')));
  }
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'admins', 'enrolled'), {});
  });
  const enrolled = env.authenticatedContext('enrolled').firestore();
  await assertSucceeds(getDocs(query(collection(enrolled, 'posts'), where('status', '==', 'pending'))));
  await assertFails(updateDoc(doc(enrolled, 'posts', 'draft'), decision('rejected', 'x'.repeat(501))));
  await assertSucceeds(updateDoc(doc(enrolled, 'posts', 'draft'), decision('rejected', 'Please revise.')));
  await assertSucceeds(getDoc(doc(author, 'posts', 'draft')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'posts', 'draft')));
  await assertFails(updateDoc(doc(enrolled, 'posts', 'draft'), decision('approved')));
});
