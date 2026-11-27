export function readingTime(body = '') {
  return `${Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220))} min read`;
}
