import { element } from './contributions';

export const productCategories = ['Website', 'iOS app', 'Android app', 'Web app', 'Other'] as const;
export const productLinkFields = [
  { key: 'websiteUrl', label: 'Website', action: 'Visit website' },
  { key: 'appStoreUrl', label: 'App Store', action: 'App Store' },
  { key: 'playStoreUrl', label: 'Play Store', action: 'Play Store' },
] as const;

export function httpsLink(value: unknown) {
  if (typeof value !== 'string' || !/^https:\/\/[^\s/?#@\\]+(?:[/?#][^\s\\]*)?$/i.test(value)) return;
  try {
    const url = new URL(value);
    if (url.href.length <= 2048 && /^(?:[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.?|\[[0-9a-f:.]+\])$/i.test(url.hostname)) return url.href;
  } catch {
    return;
  }
}

export function productLinks(data: Record<string, unknown>, showUrls = false) {
  const links = element('div', undefined, 'member-actions community-product-links');
  for (const { key, label, action } of productLinkFields) {
    const href = httpsLink(data[key]);
    if (!href) continue;
    const link = element('a', showUrls ? `${label}: ${href}` : action, showUrls ? 'text-link' : 'button member-secondary') as HTMLAnchorElement;
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener nofollow ugc';
    if (!showUrls) link.setAttribute('aria-label', `${action} for ${data.title} (opens in a new tab)`);
    links.append(link);
  }
  return links;
}
