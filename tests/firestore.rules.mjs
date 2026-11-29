import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';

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

const withPhoto = (size = 32) => {
  const bytes = new Uint8Array(size);
  bytes.set([255, 216, 255]);
  return Bytes.fromUint8Array(bytes);
};
const media = (ref) => doc(ref, 'media', 'photos');

test('a new unverified founder can publish for review with their first byline and three bounded photos atomically', async () => {
  const author = env.authenticatedContext('author', { email_verified: false }).firestore();
  const other = env.authenticatedContext('other').firestore();
  const publicDb = env.unauthenticatedContext().firestore();
  const admin = env.authenticatedContext('lead', { email: 'foundermonk@gmail.com', email_verified: true }).firestore();
  const path = ['ideas', 'with-photos'];
  const parent = doc(author, ...path);
  const images = [withPhoto(250000), withPhoto(), withPhoto()];
  const firstWrite = (photos, imageCount = photos.length) => writeBatch(author)
    .set(doc(author, 'profiles', 'author'), profile())
    .set(parent, { ...contribution(), ...fields.ideas, imageCount })
    .set(media(parent), { images: photos });

  await assertFails(firstWrite([withPhoto(250001)]).commit());
  await assertFails(firstWrite([Bytes.fromUint8Array(new Uint8Array([1, 2, 3]))]).commit());
  await assertFails(firstWrite(['not bytes']).commit());
  await assertFails(firstWrite([...images, withPhoto()]).commit());
  await assertFails(firstWrite([withPhoto()], 2).commit());
  await assertFails(setDoc(media(parent), { images }));
  await assertSucceeds(firstWrite(images).commit());
  await assertSucceeds(getDoc(media(parent)));
  await assertFails(getDoc(media(doc(other, ...path))));
  await assertFails(getDoc(media(doc(publicDb, ...path))));
  await assertSucceeds(getDoc(media(doc(admin, ...path))));
  await assertFails(setDoc(media(parent), { images }));
  await assertFails(updateDoc(parent, { imageCount: 0, updatedAt: serverTimestamp() }));
  await assertSucceeds(writeBatch(author).update(parent, { imageCount: 1, updatedAt: serverTimestamp() })
    .set(media(parent), { images: [withPhoto()] }).commit());
  await assertSucceeds(updateDoc(doc(admin, ...path), decision('approved')));
  await assertSucceeds(getDoc(media(doc(publicDb, ...path))));
  await assertFails(deleteDoc(media(parent)));
  await assertFails(setDoc(media(doc(admin, ...path)), { images }));
});

test('pending photos can be removed or withdrawn atomically and rejected photos stay private', async () => {
  const author = await authorDb();
  const publicDb = env.unauthenticatedContext().firestore();
  const admin = env.authenticatedContext('lead', { email: 'foundermonk@gmail.com', email_verified: true }).firestore();
  async function submit(id) {
    const ref = doc(author, 'posts', id);
    await assertSucceeds(writeBatch(author).set(ref, { ...contribution(), ...fields.posts, imageCount: 1 })
      .set(media(ref), { images: [withPhoto()] }).commit());
    return ref;
  }
  const editable = await submit('edit');
  await assertFails(deleteDoc(media(editable)));
  await assertSucceeds(writeBatch(author).update(editable, { imageCount: 0, updatedAt: serverTimestamp() })
    .delete(media(editable)).commit());
  const withdrawn = await submit('withdraw');
  await assertFails(deleteDoc(withdrawn));
  await assertSucceeds(writeBatch(author).delete(withdrawn).delete(media(withdrawn)).commit());
  const rejected = await submit('reject');
  await assertSucceeds(updateDoc(doc(admin, 'posts', rejected.id), decision('rejected')));
  await assertFails(getDoc(media(doc(publicDb, 'posts', rejected.id))));
  await assertSucceeds(getDoc(media(rejected)));
  await assertFails(deleteDoc(media(rejected)));
});

test('founder products require an HTTPS link, a logo, and pending review before public access', async () => {
  const author = await authorDb();
  const other = env.authenticatedContext('other').firestore();
  const publicDb = env.unauthenticatedContext().firestore();
  const admin = env.authenticatedContext('lead', { email: 'foundermonk@gmail.com', email_verified: true }).firestore();
  const fields = { ...contribution(), category: 'Web app', tagline: 'Plan your week.', description: 'A small planning app.', makerName: 'Sample Founder' };
  const valid = { ...fields, websiteUrl: 'https://example.org/planning?ref=launch#about' };
  const parent = doc(author, 'products', 'planner');
  const submit = (data, payload, imageCount = payload.images.length) => writeBatch(author)
    .set(parent, { ...data, imageCount })
    .set(media(parent), payload)
    .commit();
  const logo = withPhoto(250000);
  const images = [withPhoto(250000), withPhoto(250000), withPhoto(250000)];
  const logoOnly = { logo, images: [] };
  await assertFails(setDoc(parent, { ...valid, imageCount: 0 }));
  await assertFails(submit(valid, { images: [] }));
  await assertFails(submit(valid, { logo: withPhoto(250001), images: [] }));
  await assertFails(submit(fields, logoOnly));
  for (const websiteUrl of ['http://example.org/', 'javascript:alert(1)', 'https://', 'https://:443', 'https://example.org@untrusted.org/']) {
    await assertFails(submit({ ...fields, websiteUrl }, logoOnly));
  }
  await assertFails(submit({ ...valid, appStoreUrl: 'http://example.org/' }, logoOnly));
  await assertFails(submit({ ...valid, category: 'Unknown' }, logoOnly));
  await assertFails(submit({ ...valid, status: 'approved' }, logoOnly));
  await assertFails(submit(valid, { logo, images: [withPhoto(), withPhoto(), withPhoto(), withPhoto()] }));
  await assertSucceeds(submit(valid, { logo, images }));
  await assertFails(getDoc(doc(publicDb, 'products', parent.id)));
  await assertFails(getDoc(media(doc(publicDb, 'products', parent.id))));
  await assertFails(getDoc(media(doc(other, 'products', parent.id))));
  await assertSucceeds(getDoc(media(doc(admin, 'products', parent.id))));
  await assertFails(updateDoc(parent, decision('approved')));
  await assertFails(deleteDoc(media(parent)));
  await assertSucceeds(updateDoc(doc(admin, 'products', parent.id), decision('approved')));
  await assertSucceeds(getDocs(query(collection(publicDb, 'products'), where('status', '==', 'approved'))));
  await assertSucceeds(getDoc(media(doc(publicDb, 'products', parent.id))));
  await assertFails(setDoc(media(parent), logoOnly));

  const draft = doc(author, 'products', 'draft');
  await assertSucceeds(writeBatch(author).set(draft, {
    ...fields, appStoreUrl: 'https://apps.apple.com/us/app/test/id123456', imageCount: 0,
  }).set(media(draft), logoOnly).commit());
  await assertFails(deleteDoc(draft));
  await assertSucceeds(writeBatch(author).delete(draft).delete(media(draft)).commit());
});
