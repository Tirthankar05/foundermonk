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
  assert.match(html, /How we can help/);
  assert.match(html, /web, iOS, or Android/);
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

test('the header and hero open an inquiry and retain the email fallback', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const header = html.match(/<nav\b[^>]*>(.*?)<\/nav>/s)?.[1];
  const hero = html.match(/<section class="hero wrap"[^>]*>(.*?)<\/section>/s)?.[1];

  for (const region of [header, hero]) {
    const href = region?.match(/<a class="button button-book" href="([^"]+)" data-inquiry-trigger>Book a Call<\/a>/)?.[1];
    assert.ok(href, 'Missing the Book a Call button');
    const booking = new URL(href.replaceAll('&amp;', '&'));
    assert.equal(booking.protocol, 'mailto:');
    assert.equal(booking.pathname, 'foundermonk@gmail.com');
    assert.equal(booking.searchParams.get('subject'), 'Book a call');
    assert.match(booking.searchParams.get('body'), /book a call to discuss my idea/i);
  }
});

test('the services preselect topics offered by the project inquiry form', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const services = html.match(/<section id="services"[^>]*>(.*?)<\/section>/s)?.[1];
  const dialog = html.match(/<dialog id="project-inquiry"[^>]*>(.*?)<\/dialog>/s)?.[1];
  assert.ok(services);
  assert.ok(dialog);

  const links = [...services.matchAll(/data-inquiry-trigger="([^"]+)">([^<]+)<\/a>/g)];
  assert.deepEqual(links.map(([, topic, label]) => [topic, label]), [
    ['Build a website', 'Plan a build'],
    ['Launch an MVP', 'Start an MVP'],
    ['Maintenance &amp; support', 'Discuss maintenance'],
    ['Technical review', 'Request a review'],
  ]);
  for (const [, topic] of links) {
    assert.ok(dialog.includes(`<option value="${topic}"`));
  }
  assert.match(dialog, /action="https:\/\/formsubmit\.co\/ajax\/foundermonk@gmail\.com" method="post"/);
  assert.match(dialog, /<input name="email" type="email"[^>]* required\b/);
  assert.match(dialog, /<input name="phone" type="tel"/);
  assert.match(dialog, /<input name="name" type="text"/);
  assert.match(dialog, /<textarea name="details"/);
  assert.match(dialog, /<input name="_honey"/);
});

test('the redesign ships its paper texture and keeps the drawings decorative', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const grain = await readFile(new URL('paper-grain.svg', dist), 'utf8');

  assert.match(grain, /<feTurbulence\b/);
  assert.match(html, /<svg class="hero-underline sketch"[^>]+aria-hidden="true"/);
  assert.match(html, /<div class="community-art" data-sketch aria-hidden="true">/);
  assert.match(html, /<svg class="contact-doodle sketch"[^>]+aria-hidden="true"/);
});
