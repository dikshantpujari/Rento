# RENTO — campus rentals

RENTO is a student-to-student rental marketplace prototype for short-term campus needs. This build is a responsive React and TypeScript single-page app with a browser-local demo mode and an optional Firebase backend.

The demo uses fictional sample listings, fictional account names, and representative product photographs. It does not claim that an item is actually owned or available from a particular student. No payment is collected, no student identity is verified in demo mode, and no traction or customer feedback is fabricated.

## Run the demo

Requirements: Node.js 22 or newer and npm.

```sh
npm install
npm run dev
```

Open the local address printed by Vite, usually `http://127.0.0.1:5173`.

With Firebase settings left blank, the app starts in **Demo mode**. Sign in from the header and choose either sample student:

- **Aanya · owner** has listings and one pending request from Kabir for the sample projector. She can accept or decline it, publish a listing, and manage it in the dashboard.
- **Kabir · renter** can search, open an item, request dates, save favourites, cancel a pending request, and see the request he sent.

Use the profile menu to switch between Aanya and Kabir. A demo listing, request, favourite, report, or feedback response is stored in this browser only; it does not sync to another device. To restore the original fictional data, use **My profile → Reset demo workspace** and confirm.

## Main features

- Homepage, mobile navigation, campus categories, and responsive listing cards.
- Search by title, description, or category; category, availability, and price filters; newest and price sorting; load-more results.
- Item details, representative gallery images, owner and pickup information, duration limits, favourites, and related listings.
- Inclusive rental days: the start date and end date are both billable. A same-day rental is one day. The estimate is `daily rate × billable days + refundable deposit`; the deposit stays a separate line. It is an estimate only.
- Pending, accepted, rejected, cancelled, and completed request states. Only the listing owner may accept or decline a pending request. Renters can cancel pending requests. Owners can mark accepted requests completed. Accepted date overlaps are checked in demo mode and atomically in the Firebase function.
- Create, edit, save as draft, publish, and unpublish listings. Image files are validated and previewed. Demo images are resized before browser storage; Firebase images upload to Cloud Storage.
- Dashboard sections for profile, listings, requests sent, requests received, and favourites.
- Feedback form and listing-report form. Demo entries are stored in this browser. Real-mode feedback writes to Firestore; reports are recorded as feedback and are not monitored by a live moderation service.
- Firestore and Storage rules; trusted Cloud Functions for campus authorization and rental request pricing/status transitions; optional Resend notification functions.
- Vitest checks for date math, rental duration limits, price breakdowns, and accepted-booking overlap rules.

## Stack and project layout

- React 19, TypeScript 5, Vite 7, React Router 7, Lucide icons.
- Firebase JavaScript SDK for Google sign-in, Firestore, and Storage when configured.
- Firebase Functions v2 and Admin SDK for trusted authorization and request operations.
- Demo data layer is separate from Firebase access in `src/data/` and `src/services/`.

```text
src/
  components/       Navigation, site layout, listing cards
  data/             Fictional sample listings and browser-local demo store
  pages/            Home, explore, item, listing form, dashboard, feedback, safety
  services/         Demo/Firebase data operations and authentication
  utils/            Rental date and estimate rules
functions/src/      Trusted Firebase functions and optional email triggers
public/images/      Drop-in folder for your own bundled listing photos
firestore.rules     Firestore access and validation rules
storage.rules       Campus-only listing image rules
tests/              Automated rental calculation tests
```

## Environment variables

Copy `.env.example` to `.env.local`. Leave Firebase values blank for the local demo.

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
VITE_CAMPUS_NAME=PEC Chandigarh
```

`VITE_CAMPUS_NAME` is a display label. Do not put the allowed student email domain in a browser variable. Firebase client configuration values are public app identifiers; Firebase Security Rules and the server-side claim enforce authorization. Never put service-account credentials, a Resend key, or other private secrets in `VITE_*` variables.

The app switches to Firebase only when API key, auth domain, project ID, storage bucket, and app ID are all set. Once configured, a network or Firebase error is shown as an error; the app does not silently save a failed real operation to the demo dataset.

## Configure Firebase

1. Create a Firebase project and register a web app. Enable Google under **Authentication → Sign-in method**. Add your local and production hostnames under the Authentication authorized domains.
2. Create Cloud Firestore and a default Cloud Storage bucket. Deploy `firestore.rules` and `storage.rules` from this project. Set the correct campus label in the functions parameters if it differs from the default.
3. Copy the web app’s public config into `.env.local`. Set `VITE_FIREBASE_FUNCTIONS_REGION` to the same region you deploy below if you change the default.
4. Install the Firebase CLI, sign in, select the Firebase project, and install/build the functions:

   ```sh
   npm install -g firebase-tools
   firebase login
   firebase use --add
   cd functions
   npm install
   npm run build
   cd ..
   ```

5. In `functions/.env.<your-firebase-project-id>`, set the values after confirming the campus domain with the institution. No PEC email suffix is guessed or hardcoded in this code:

   ```dotenv
   CAMPUS_ALLOWED_DOMAINS=replace-with-the-verified-campus-domain
   CAMPUS_NAME=PEC Chandigarh
   APP_SITE_URL=http://127.0.0.1:5173
   EMAIL_FROM=
   ```

   Multiple permitted domains can be comma-separated. This server-only file is ignored by Git. `ensureCampusAccess` verifies a Google account’s verified email against this list and grants a server-set Firebase custom claim. Firestore and Storage rules require that claim; client-side UI checks are not the security boundary.

6. Deploy the core services first:

   ```sh
   firebase deploy --only firestore:rules,storage,functions:ensureCampusAccess,functions:createRentalRequest,functions:updateRentalRequestStatus
   ```

7. For email notices, verify a sending domain with Resend, set `EMAIL_FROM` to its approved sender, save the API key in Firebase Secret Manager, then deploy the two notification triggers:

   ```sh
   firebase functions:secrets:set RESEND_API_KEY
   firebase deploy --only functions:notifyOwnerOfNewRequest,functions:notifyRenterOfStatusChange
   ```

   The owner is notified of a new request. The renter is notified after an owner decision. If the email provider is not configured, app actions still use in-app feedback; the app never claims an email was sent.

Google’s sign-in setup follows the [Firebase Google sign-in guide](https://firebase.google.com/docs/auth/web/google-signin). Review the access logic in `firestore.rules` and `storage.rules` before deployment; test rule changes with the Firebase Emulator or Rules Simulator.

### Firebase billing note

Firebase currently requires the pay-as-you-go **Blaze** plan for Cloud Functions deployment and Cloud Storage for Firebase. Blaze is usage-based and can incur charges; this project does not create or upgrade Firebase resources. Review current pricing and set budget alerts before enabling these services. See the [Cloud Functions setup guide](https://firebase.google.com/docs/functions/get-started) and [Cloud Storage setup guide](https://firebase.google.com/docs/storage/web/start).

## Images

Sample listing and hero photos are representative Unsplash image URLs in `src/data/demo.ts` and `src/pages/HomePage.tsx`. They are explicitly described in the UI as sample/illustrative photos, not as images of the named owner’s actual item. Unsplash states that its images may be used for free under its [license](https://unsplash.com/license). Replace the URLs with your own photos or add local files to `public/images/` and update the corresponding listing records. The app uses fixed crop behavior and image fallbacks.

## Run tests and build

```sh
npm test
npm run build
npm run preview
```

`npm test` runs the rental calculation tests. The production bundle is written to `dist/`.

## Deploy the frontend

Connect the repository to Vercel with `outputs/rento` as the project root. The included `vercel.json` builds with `npm run build`, serves `dist`, and rewrites direct route visits to the SPA entry. Add the Firebase `VITE_*` values to Vercel’s project environment for the desired deployment environment. Add the deployed Vercel hostname to Firebase Authentication’s authorized domains, then redeploy the frontend.

The app is not deployed by this project. Backend functions and rules deploy separately with the Firebase CLI. Email requires an approved sender and a server-side Resend key as described above.

## Implemented versus configured

**Works immediately in demo mode:** browse/search/filter/sort; item details and inclusive estimates; demo sign-in with two sample accounts; local listing creation and management; sample renter and owner request workflows; favourites; feedback; listing reports; mobile layouts.

**Works after Firebase setup:** Google popup sign-in and persistent sessions; server-checked campus domain; cross-device published listings; private user-specific dashboard data; Storage photo uploads; server-calculated rental requests and overlap protection; authorized status transitions; Firestore feedback storage; optional server-side email notices.

**Not part of this prototype:** payment collection, refunds, identity document checks, guaranteed item quality or availability, insurance, live moderation, a dispute service, ratings, or reviews. No fake customer feedback is included.

## Known limits

- Demo data and demo accounts exist only in this browser’s local storage and can be edited by that browser user. Do not use demo mode for real rentals.
- Product photos use remote Unsplash URLs and need internet access; browser-provided images are only used for listings created on that device. Firebase uploads are shared only after Storage is configured.
- Email functions require Firebase deployment, a verified Resend sender, and a configured Secret Manager value. Notifications are not enabled by this source tree alone.
- The initial campus name is configurable, but the permitted email domain must be confirmed with the campus before it is set server-side.
- No real account, billing plan, Firebase project, email service, or public deployment has been configured.
