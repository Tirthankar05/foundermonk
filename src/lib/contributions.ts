import { collection, doc, getDoc, getDocs, query, where, type DocumentData, type Firestore } from 'firebase/firestore/lite';
import type { User } from 'firebase/auth';
import { email } from '../data/site';

export const kinds = ['posts', 'meetups', 'ideas', 'products'] as const;
export type Kind = typeof kinds[number];
export const kindNames = { posts: 'Journal', meetups: 'Meetup', ideas: 'Idea', products: 'Product' };

export function kindFrom(value: string | null): Kind | undefined {
  return kinds.find((kind) => kind === value);
}

export function getApproved(db: Firestore, kind: Kind) {
  return getDocs(query(collection(db, kind), where('status', '==', 'approved')));
}

export async function isAdmin(db: Firestore, user: User) {
  return (user.emailVerified && user.email === email) || (await getDoc(doc(db, 'admins', user.uid))).exists();
}

export function element(tag: string, text?: string, className?: string) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function reviewDetails(kind: Kind, data: DocumentData) {
  if (kind === 'posts') return [data.category, data.excerpt, data.body];
  if (kind === 'products') return [`Made by ${data.makerName} · ${data.category}`, data.tagline, data.description];
  if (kind === 'meetups') return [
    `${data.city}, ${data.country} · ${data.region} · ${meetupDate(data.date)}`,
    `Coordinates: ${data.lat}, ${data.lng}`, data.format, data.description,
  ];
  return [data.stage, data.description];
}

export function meetupDate(date: { toDate(): Date }) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(date.toDate());
}
