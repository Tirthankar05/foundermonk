import { Bytes, doc, getDoc, type DocumentReference } from 'firebase/firestore/lite';

export const maxPhotos = 3;
const maxPhotoBytes = 250_000;
const maxPhotoSide = 1280;

export function photosRef(parent: DocumentReference) {
  return doc(parent, 'media', 'photos');
}

export async function preparePhoto(file: File, square = false) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Unsupported image');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Image processing unavailable');
    const crop = Math.min(bitmap.width, bitmap.height);
    const width = square ? crop : bitmap.width;
    const height = square ? crop : bitmap.height;
    let scale = Math.min(1, (square ? 512 : maxPhotoSide) / Math.max(width, height));
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, (bitmap.width - width) / 2, (bitmap.height - height) / 2,
        width, height, 0, 0, canvas.width, canvas.height);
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

function isJpeg(image: unknown): image is Bytes {
  return image instanceof Bytes && image.toBase64().startsWith('/9j/');
}

export async function readMedia(parent: DocumentReference, count = 0, withLogo = false) {
  if (!count && !withLogo) return { images: [] as Bytes[] };
  const data = (await getDoc(photosRef(parent))).data();
  const images: unknown = data?.images;
  const logo: unknown = data?.logo;
  if (!Array.isArray(images) || images.length !== count || count > maxPhotos || !images.every(isJpeg)
    || (withLogo && !isJpeg(logo))) {
    throw new Error('Invalid submission photos');
  }
  return { images, logo: isJpeg(logo) ? logo : undefined };
}

export async function showPhotos(container: HTMLElement, parent: DocumentReference, count: number, title: string, coverOnly = false) {
  try {
    const { images: photos } = await readMedia(parent, count);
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
