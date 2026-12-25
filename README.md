# Pantry Pilot

A lightweight pantry inventory app for tracking what you have, spotting low-stock staples, and checking what is close to expiring. Pantry Pilot is a small, single-user MERN project: the React interface talks to an Express API, which persists inventory records in MongoDB.

## Features

- Add, edit, and remove pantry items.
- Track quantity, unit, category, a low-stock threshold, and an optional best-before date.
- Search by item name and filter by category or stock status.
- Review inventory totals, low-stock items, and items expiring within seven days.
- Validate input in both the browser and API; receive clear loading and error feedback.

## Technology and architecture

- **MongoDB + Mongoose:** persistent inventory documents and schema constraints.
- **Express + Node.js:** JSON REST API, request validation, CORS, and centralized errors.
- **React + Vite:** responsive single-page interface.

```text
client/  React app (Vite)  ── HTTP /api ──>  server/  Express API  ──>  MongoDB
```

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- MongoDB running locally, or a MongoDB Atlas connection string

## Setup and run

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`.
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

4. Open <http://localhost:5173>. The API listens on <http://localhost:5000>.

To insert a small set of sample pantry records into an empty database, run `npm run seed`. The script does not add duplicates when the collection already contains records.

## Tests and production build

```sh
npm test
npm run build
```

The API tests use an in-memory MongoDB instance, so they do not modify your configured database. The production build creates static files in `client/dist`.

## Deploy (Render API + Vercel frontend)

Deployment configuration is included in `render.yaml` and `client/vercel.json`. A live deployment still needs your Render, Vercel, and MongoDB Atlas accounts.

1. **Create MongoDB Atlas resources.** Create a cluster and database user, then copy the application's `mongodb+srv://` connection string. In Atlas Network Access, allow only the Render service's outbound IP ranges when possible. Do not use `0.0.0.0/0` unless you understand and accept the additional exposure.
2. **Deploy the API on Render.** In Render, create a Blueprint from this repository and deploy `render.yaml`. Set `MONGODB_URI` to the Atlas connection string in Render's private environment-variable settings. Set `CLIENT_URL` to the Vercel production origin (for example, `https://your-project.vercel.app`).
3. **Deploy the frontend on Vercel.** Import this repository, set the Root Directory to `client`, and add `VITE_API_URL` with the Render API URL ending in `/api` (for example, `https://pantry-pilot-api.onrender.com/api`). Deploy the project.
4. **Verify the deployment.** Open `https://<your-render-service>.onrender.com/api/health` and expect `{"status":"ok"}`. Then open the Vercel URL and confirm the pantry loads. If you receive a CORS error, update Render's `CLIENT_URL` to exactly match the Vercel origin and redeploy.

Keep `MONGODB_URI` only in Render's private environment settings. `VITE_API_URL` is intentionally public because it is compiled into the browser bundle. Never commit production credentials or paste them into chat.

## Demo

No hosted demo is configured yet. For a short local walkthrough:

1. Start MongoDB, run `npm run seed`, then start the app with `npm run dev`.
2. Open <http://localhost:5173> to see the sample inventory and its low-stock and use-soon counts.
3. Add a pantry item, edit its quantity to clear its low-stock status, then search or filter the list.
4. Remove the sample item when you are done.

The API integration tests also exercise create, list, update, delete, and invalid-input workflows against an in-memory MongoDB instance.

## Code0 development experience

The assessment requests 3–5 Code0-assisted development activities. I could not complete these activities in this session: VS Code reported user activity each time I tried to open its Extensions view, and I did not bypass that restriction or claim unperformed Code0 usage. The extension must be installed and used before this section can honestly describe Code0-assisted tasks. The implementation and tests below were independently reviewed and run without claiming Code0 assistance.

## Known limitations

- This demo has no accounts or per-user data isolation; do not expose it publicly with private inventory data.
- Expiration reminders are shown in the app, not sent as notifications.
- A live hosted deployment is not included until the provider accounts and Atlas cluster are configured.
