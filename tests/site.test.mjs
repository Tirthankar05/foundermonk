import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const dist = new URL('../dist/', import.meta.url);

test('the default build includes the registered Firebase web project', async () => {
  if (process.env.PUBLIC_FIREBASE_USE_EMULATORS === 'true' || process.env.PUBLIC_FIREBASE_PROJECT_ID) return;
  const assets = new URL('_astro/', dist);
  const files = (await readdir(assets)).filter((file) => file.endsWith('.js'));
  const scripts = await Promise.all(files.map((file) => readFile(new URL(file, assets), 'utf8')));
  assert.ok(scripts.some((script) => script.includes('foundermonk-59123')));
});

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

test('the products showcase links to both official sites and ships both product logos', async () => {
  const home = await readFile(new URL('index.html', dist), 'utf8');
  const community = await readFile(new URL('community/index.html', dist), 'utf8');
  const showcase = home.match(/<section id="products"[^>]*>(.*?)<\/section>/s)?.[1];
  assert.ok(showcase);
  assert.match(home, /href="#products">Products<\/a>/);
  assert.match(community, /href="\/#products">Products<\/a>/);
  for (const [name, logo, website] of [
    ['Thirty', 'thirty-logo.svg', 'https://tirthankar05.github.io/thirty-site/'],
    ['Wind Mind', 'wind-mind-logo.png', 'https://wind-mind.com/'],
  ]) {
    const cards = [...showcase.matchAll(/<article\b[^>]*>(.*?)<\/article>/gs)];
    const card = cards.find(([, html]) => html.includes(`>${name}</h3>`))?.[1];
    assert.ok(card, `Missing product: ${name}`);
    assert.ok(card.includes(`src="/${logo}"`));
    assert.ok(card.includes(`href="${website}" target="_blank" rel="noopener noreferrer"`));
    assert.match(card, /Coming soon/);
    assert.ok((await readFile(new URL(logo, dist))).length > 0);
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

test('the journal links to three founder-authored posts and keeps submissions separate', async () => {
  const home = await readFile(new URL('index.html', dist), 'utf8');
  const blog = await readFile(new URL('blog/index.html', dist), 'utf8');
  const links = [...new Set([...blog.matchAll(/href="\/blog\/([^"]+)\/"/g)].map(([, slug]) => slug))];
  assert.match(home, /From the journal/);
  assert.match(blog, /Featured story/);
  assert.match(blog, /review every submission before publication/);
  assert.match(blog, /href="\/submit\/\?type=posts">Write for Founder Monk/);
  assert.match(blog, /id="approved-posts"/);
  assert.equal(links.length, 3);
  for (const slug of links) {
    const article = await readFile(new URL(`blog/${slug}/index.html`, dist), 'utf8');
    assert.match(article, /Founder Monk Team/);
    assert.match(article, /\d+ min read/);
    assert.match(article, /class="post-prose"/);
  }
});

test('community map pins target the city list and keep interest separate from confirmed events', async () => {
  const home = await readFile(new URL('index.html', dist), 'utf8');
  const community = await readFile(new URL('community/index.html', dist), 'utf8');
  const map = await readFile(new URL('world-land.svg', dist), 'utf8');
  assert.match(map, /viewBox="0 0 1000 460"/);
  assert.match(home, /data-dialog="join-community">Meet the community/);
  assert.match(home, /data-dialog="join-community">Express interest/);
  assert.match(community, /proposed hubs, not scheduled events/);
  assert.match(community, /<select id="meetup-region"/);
  const pins = [...community.matchAll(/href="#hub-([^"]+)" class="map-pin"/g)];
  assert.ok(pins.length > 1);
  for (const [, city] of pins) {
    assert.ok(community.includes(`id="hub-${city}"`));
    assert.ok(community.includes(`data-summary="${city}"`));
  }
  assert.doesNotMatch(community, /Dhaka/i);
  assert.match(community, /data-pin="delhi" data-region="Asia Pacific" aria-label="Delhi, India, forming"/);
  assert.match(community, /data-pin="bangalore" data-region="Asia Pacific" aria-label="Bangalore, India, forming"/);
  assert.match(community, /data-pin="chicago" data-region="Americas" aria-label="Chicago, United States, forming"/);
  assert.match(community, /name="_subject" value="New Founder Monk community member"/);
  assert.match(community, /href="\/submit\/\?type=meetups">Host a meetup in your city/);
});

test('the account, contribution, moderation, and public idea pages work as static routes', async () => {
  const [account, submit, admin, ideas, post] = await Promise.all(
    ['account', 'submit', 'admin', 'ideas', 'blog/post'].map((route) => readFile(new URL(`${route}/index.html`, dist), 'utf8')),
  );
  assert.match(account, /Connect to Firebase to use member accounts/);
  assert.match(account, /Continue with Google/);
  assert.match(account, /Reset password/);
  for (const type of ['posts', 'meetups', 'ideas']) {
    assert.match(submit, new RegExp(`data-fields="${type}"`));
    assert.match(admin, new RegExp(`data-kind="${type}"`));
  }
  assert.match(submit, /reviews every submission before it goes public/);
  assert.match(admin, /id="moderation-panel"[^>]* hidden/);
  assert.match(ideas, /id="approved-ideas"/);
  assert.match(post, /id="approved-post-header" hidden/);
});

test('the composer advertises signup, writing, photos, and approval before publication', async () => {
  const submit = await readFile(new URL('submit/index.html', dist), 'utf8');
  const account = await readFile(new URL('account/index.html', dist), 'utf8');
  assert.match(submit, /id="submit-signup"[^>]*>Create an account/);
  assert.match(submit, /<select id="submit-type">.*Idea.*Journal post.*Meetup/s);
  assert.match(submit, /<textarea[^>]*id="contribution-writing"[^>]*rows="12"[^>]*required/);
  assert.match(submit, /id="contribution-files"[^>]*accept="image\/jpeg,image\/png,image\/webp"[^>]*multiple/);
  assert.match(submit, /id="contribution-previews"/);
  assert.match(submit, /Your writing and photos stay private until approved/);
  assert.match(submit, />Publish for review<\/button>/);
  assert.match(account, /id="submission-confirmation"[^>]*role="status"/);
});

test('community products follow Our products and use the same composer, account, and moderation pages', async () => {
  const [home, directory, submit, account, admin] = await Promise.all(
    ['index.html', 'products/index.html', 'submit/index.html', 'account/index.html', 'admin/index.html']
      .map((file) => readFile(new URL(file, dist), 'utf8')),
  );
  assert.match(home, /<\/section>\s*<section id="other-products"[^>]*>.*?Other products\./s);
  assert.match(home, /id="products".*?Our products\..*?id="other-products".*?id="community"/s);
  assert.match(home, /href="\/products\/">Browse all founder products/);
  for (const page of [home, directory]) {
    assert.match(page, /href="\/submit\/\?type=products">Showcase your product/);
    assert.match(page, /data-product-cards/);
  }
  assert.match(directory, /Browse community products/);
  const fields = submit.match(/<fieldset[^>]*data-fields="products"[^>]*>(.*?)<\/fieldset>/s)?.[1];
  assert.ok(fields);
  assert.match(fields, /Maker name/);
  assert.match(fields, /Website.*iOS app.*Android app.*Web app.*Other/s);
  for (const link of ['websiteUrl', 'appStoreUrl', 'playStoreUrl']) assert.match(fields, new RegExp(`name="${link}" type="url"`));
  assert.match(fields, /id="contribution-logo" type="file"/);
  assert.match(submit, /<option value="products">Product<\/option>/);
  assert.match(account, /href="\/submit\/\?type=products">Showcase a product/);
  assert.match(admin, /data-kind="products"/);
});
