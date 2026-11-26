import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const dist = new URL('../dist/', import.meta.url);

test('the static homepage exposes its sections and working navigation targets', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const anchors = [...html.matchAll(/\bhref="#([^"]+)"/g)].map((match) => match[1]);

  for (const id of ['about', 'services', 'community', 'social', 'contact']) {
    assert.ok(ids.includes(id), `Missing section: ${id}`);
  }
  for (const anchor of anchors) {
    assert.ok(ids.includes(anchor), `Broken navigation target: ${anchor}`);
  }
  assert.match(html, /Website development/);
  assert.match(html, /iOS &amp; ANDROID/i);
  assert.match(html, /Coming soon/);
});

test('the built site includes the supplied branding and both email actions', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  assert.match(html, /src="\/founder-monk-logo\.png"/);
  assert.match(html, /href="\/favicon\.png"/);
  assert.match(html, /href="mailto:foundermonk@gmail\.com"/);
  assert.match(html, /href="mailto:foundermonk@gmail\.com\?subject=Founder%20Monk%20community"/);

  for (const file of ['founder-monk-logo.png', 'favicon.png']) {
    const data = await readFile(new URL(file, dist));
    assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
});

test('the header and hero both offer to book a call by email', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const header = html.match(/<nav\b[^>]*>(.*?)<\/nav>/s)?.[1];
  const hero = html.match(/<section class="hero wrap"[^>]*>(.*?)<\/section>/s)?.[1];

  for (const region of [header, hero]) {
    const href = region?.match(/<a class="button button-book" href="([^"]+)">Book a Call<\/a>/)?.[1];
    assert.ok(href, 'Missing the Book a Call button');
    const booking = new URL(href.replaceAll('&amp;', '&'));
    assert.equal(booking.protocol, 'mailto:');
    assert.equal(booking.pathname, 'foundermonk@gmail.com');
    assert.equal(booking.searchParams.get('subject'), 'Book a call');
    assert.match(booking.searchParams.get('body'), /book a call to discuss my idea/i);
  }
});
