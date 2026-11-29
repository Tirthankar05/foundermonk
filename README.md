# Founder Monk

Static marketing and community site for Founder Monk, built with Astro and plain CSS. Requires Node.js 24.12 or later.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 4321
```

Build and check the generated site:

```sh
npm run build
npm test
```

The deployable files are in `dist/`. The starter journal articles and proposed meetup hubs are built statically and remain available if Firebase is unavailable. Social links can be added to the “Social media” section in `src/pages/index.astro` once the channels launch.

Project inquiries are sent through FormSubmit to `foundermonk@gmail.com`. Before relying on live delivery, make a test inquiry with non-sensitive details, confirm FormSubmit’s activation email from the recipient inbox if prompted, and verify that a subsequent test arrives. If JavaScript is unavailable or the form cannot confirm submission, visitors can send the inquiry through their own email client instead.

The Join the Community form also uses FormSubmit. Member accounts, journal submissions, meetup proposals, ideas, and founder products use Firebase. Submissions and their images begin private and pending; only approved submissions appear on the journal, map, idea board, or product directory. Up to three photos or screenshots are resized to JPEG in the browser and saved in Firestore; product listings also require a square logo and at least one HTTPS link. No Cloud Storage bucket is required. Starter articles live in `src/content/journal/`; proposed meetup hubs live in `src/data/meetups.ts`.

## Local Firebase development

Install Java 21 or later and ensure it is on your PATH. The site uses the live project by default, so set the emulator flag and leave the Firebase config overrides unset for local testing. Run these commands in separate terminals:

```sh
npm run emulators
PUBLIC_FIREBASE_USE_EMULATORS=true npm run dev -- --host 0.0.0.0 --port 4321
```

Open `http://localhost:4321/submit/` and sign up. The site returns you directly to the composer, where you can enter a display name with your first contribution. Members don’t need to verify their email to contribute. To test moderation, create a separate account with `foundermonk@gmail.com`, send its verification email, and open the verification link printed by the Auth emulator. Click “I’ve verified my email” on the account page, then open `/admin/`. Use a different browser profile to keep the submitting account signed in separately. Stop the running emulators before using `npm run test:rules`, which launches a fresh Firestore emulator.

## Live Firebase

1. The default web app is registered in `foundermonk-59123`. Before deploying to a new Firebase project, register a web app, create a Firestore database, and enable Email/Password and Google sign-in in Authentication. Add the deployed hostname to Authentication’s authorized domains.
2. The checked-in public web config is used when no environment variables are set. To use a different project, copy the settings in `.env.example` from that project's web app configuration into your local environment or hosting provider’s build environment. Leave `PUBLIC_FIREBASE_USE_EMULATORS` unset or false on the host. Never put a service account key in these settings.
3. Sign in to Firebase CLI and deploy the rules using the real project ID, not the demo alias:

   ```sh
   npx firebase login
   npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
   ```

4. Build and deploy the Astro site. Sign in and verify `foundermonk@gmail.com` to moderate submissions. A Firebase project operator can grant another account moderation access by creating `admins/<Firebase Auth UID>` in the Firestore console. Users cannot grant themselves that access.

The local meetup-map SVG is derived from [Natural Earth 1:110m Land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/), a public-domain map dataset.
