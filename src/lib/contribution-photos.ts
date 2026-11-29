import { Bytes, doc, getDoc, type DocumentReference } from 'firebase/firestore/lite';

export const maxPhotos = 3;
const maxPhotoBytes = 250_000;
const maxPhotoSide = 1280;

export function photosRef(parent: DocumentReference) {
  return doc(parent, 'media', 'photos');
}

export async function preparePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Unsupported image');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Image processing unavailable');
    let scale = Math.min(1, maxPhotoSide / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', .82));
      if (jpg?.type === 'image/jpeg' && jpg.size <= maxPhotoBytes) {
        return Bytes.fromUint8Array(new Uint8Array(await jpg.arrayBuffer()));
      }
      scale *= .7;
    }
    throw new Error('Image is too large');
  } finally {
    bitmap.close();
  }
}

export function photoElement(photo: Bytes, alt: string) {
  const image = document.createElement('img');
  image.alt = alt;
  image.src = `data:image/jpeg;base64,${photo.toBase64()}`;
  return image;
}

export async function readPhotos(parent: DocumentReference, count: number) {
  if (!count) return [];
  const images: unknown = (await getDoc(photosRef(parent))).data()?.images;
  if (!Array.isArray(images) || images.length !== count || count > maxPhotos || !images.every((image) =>
    image instanceof Bytes && image.toBase64().startsWith('/9j/'))) {
    throw new Error('Invalid submission photos');
  }
  return images as Bytes[];
}

export async function showPhotos(container: HTMLElement, parent: DocumentReference, count: number, title: string, coverOnly = false) {
  try {
    const photos = await readPhotos(parent, count);
    if (!photos.length) return;
    const gallery = document.createElement('div');
    gallery.className = 'contribution-photos';
    for (const [index, photo] of (coverOnly ? photos.slice(0, 1) : photos).entries()) {
      const image = photoElement(photo, `Photo ${index + 1} accompanying ${title}`);
      image.loading = 'lazy';
      image.addEventListener('error', () => image.remove(), { once: true });
      gallery.append(image);
    }
    if (coverOnly) container.prepend(gallery);
    else container.append(gallery);
  } catch {
    // Approved text stays readable if a photo can't be loaded.
  }
}
