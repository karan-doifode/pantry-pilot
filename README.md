# Pantry Pilot

A lightweight pantry inventory app for tracking what you have, spotting low-stock staples, and checking what is close to expiring. Pantry Pilot is a small MERN app: the React interface talks to an authenticated Express API, which stores users and their isolated inventory in MongoDB.

## Features

- Register and sign in with an email and password; passwords are stored as bcrypt hashes.
- Keep each account's pantry private with bearer-token authentication and owner-scoped API queries.
- Add, edit, and remove pantry items.
- Track quantity, unit, category, a low-stock threshold, and an optional best-before date.
- Search by item name and filter by category or stock status.
- Review inventory totals, low-stock items, and items expiring within seven days.
- Validate input in both the browser and API; receive clear loading, authentication, and error feedback.
- Apply security headers and rate-limit authentication attempts.

## Technology and architecture

- **MongoDB + Mongoose:** persistent inventory documents and schema constraints.
- **Express + Node.js:** JSON REST API, request validation, CORS, and centralized errors.
- **React + Vite:** responsive single-page interface.

```text
client/  React app (Vite)  ── bearer-token HTTP /api ──>  server/  Express + Mongoose  ──>  MongoDB
                                                       /api/auth: register, login, current user
                                                       /api/items: authenticated, user-scoped CRUD
```

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- MongoDB running locally, or a MongoDB Atlas connection string

## Setup and run

1. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` and replace `JWT_SECRET` with a unique random value of at least 32 bytes. Keep this secret private.
2. From the project root, install each workspace's dependencies:

   ```sh
   npm install
   npm install --prefix server
   npm install --prefix client
   ```

3. Start MongoDB, then run the API and React development server:

   ```sh
   npm run dev
   ```

4. Open <http://localhost:5173> and create an account. The API listens on <http://localhost:5000>.

To insert sample records for an account, first register it in the app, set `SEED_EMAIL` in `server/.env` to that account's email, then run `npm run seed` from the project root. Seeding skips that account if it already has pantry items; it does not seed other users.

## Tests and production build

```sh
npm test
npm run build
```

The API tests use an in-memory MongoDB instance, so they do not modify your configured database. The production build creates static files in `client/dist`.

## Deploy (Render API + Vercel frontend)

Deployment configuration is included in `render.yaml` and `client/vercel.json`.

The live application is deployed at <https://pantry-pilot-pearl.vercel.app>, with its API at <https://pantry-pilot-api.onrender.com>. The API uses MongoDB Atlas; `MONGODB_URI` and `JWT_SECRET` are stored in Render's private environment settings, not in this repository.

To reproduce the deployment:

1. Create a MongoDB Atlas database user with only `readWrite` access to `pantry-pilot`. Allow the Render service's outbound IP ranges in Atlas Network Access.
2. Set `MONGODB_URI` in Render's private environment settings. Include `/pantry-pilot` in the URI path before any query options so Mongoose uses the authorized database. Render generates `JWT_SECRET`; set `CLIENT_URL` to the exact Vercel origin.
3. Set the frontend's `VITE_API_URL` to the Render API's `/api` URL in Vercel and deploy.
4. Verify <https://pantry-pilot-api.onrender.com/api/health> returns `{"status":"ok"}`, then register or sign in and add a pantry item from the frontend.

Keep production credentials only in the hosting providers' private environment settings. `VITE_API_URL` is intentionally public because it is compiled into the browser bundle. Never commit credentials or paste them into chat.

**Network access note:** This Atlas project currently has a `0.0.0.0/0` IP access entry, which permits connection attempts from any IP. Remove it after confirming that no other services using this Atlas project depend on it; prefer specific service IP ranges.

## Screenshots and demo

The hosted app is available at <https://pantry-pilot-pearl.vercel.app>.

| Sign in | Empty pantry |
| --- | --- |
| ![Pantry Pilot sign-in screen](./docs/screenshots/sign-in.png) | ![Pantry Pilot empty pantry overview](./docs/screenshots/pantry-empty.png) |

| Add an item | Low-stock item |
| --- | --- |
| ![Pantry Pilot add-item form](./docs/screenshots/add-item-form.png) | ![Pantry Pilot pantry with a low-stock item](./docs/screenshots/low-stock-item.png) |

The database screenshot below shows the persisted account document. Personal account identifiers and the password hash have been redacted.

![Redacted MongoDB Atlas user document](./docs/screenshots/atlas-user-record.png)

To try the main workflow, create an account, add an item, edit its quantity, and use search or filters to find it. You can also sign out and create a second account to verify that each account sees only its own pantry. The API integration tests exercise create, list, update, delete, authentication, and invalid-input workflows against an in-memory MongoDB instance.

## Code0 development experience

The assessment requests 3–5 Code0-assisted development activities. Code0 was not used during this implementation, so I cannot honestly claim Code0-assisted tasks. This requirement remains outstanding: use the Code0 VS Code extension for several specific development or review tasks, independently verify each result, and replace this note with the actual tasks and outcomes before submitting.

## Known limitations

- Existing inventory records created before authentication have no owner and are intentionally not exposed to any account. Back up the database and explicitly migrate those records to an account before expecting them to appear; the app does not guess an owner.
- Signing out clears the browser's session token; already-issued tokens remain valid until their configured expiry (one day by default).
- Expiration reminders are shown in the app, not sent as notifications.
- The free Render service may spin down when idle, so the first request after inactivity can take about 50 seconds or longer.
