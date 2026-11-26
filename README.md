# Founder Monk

Static marketing site for Founder Monk, built with Astro and plain CSS. Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 4321
```

Build and check the generated site:

```sh
npm run build
npm test
```

The deployable files are in `dist/`. The contact and community interest links open the visitor’s email client; the site does not collect sign-ups or send email itself. Social links can be added to the “Social media” section in `src/pages/index.astro` once the channels launch.
