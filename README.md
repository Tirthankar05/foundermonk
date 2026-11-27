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

The deployable files are in `dist/`. The contact and community interest links open the visitor’s email client. Social links can be added to the “Social media” section in `src/pages/index.astro` once the channels launch.

Project inquiries are sent through FormSubmit to `foundermonk@gmail.com`. Before relying on live delivery, make a test inquiry with non-sensitive details, confirm FormSubmit’s activation email from the recipient inbox if prompted, and verify that a subsequent test arrives. If JavaScript is unavailable or the form cannot confirm submission, visitors can send the inquiry through their own email client instead.

Community interest, meetup proposals, and journal submissions use the same inbox. Submission does not add a member to a directory, schedule an event, or publish a post. The approval workflow is not implemented. Published journal entries live in `src/content/journal/`; proposed meetup hubs live in `src/data/meetups.ts`.

The local meetup-map SVG is derived from [Natural Earth 1:110m Land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/), a public-domain map dataset.
