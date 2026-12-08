# Run My Errand — Project Documentation

This guide describes the main application in this repository, how its parts fit together, how to configure and run it, and what its current implementation does. It is based on the source code, not a future-state design.

For requirements and acceptance criteria, see [the SRS](./SRS.md). The canonical MySQL table definitions are in [the schema file](../database/schema.sql).

## 1. Product overview

Run My Errand (RME) is a Ghana-based assistance and coordination company serving individuals, families, businesses and clients abroad. Its services include personal and lifestyle assistance, corporate support, property coordination, procurement, site inspections, documentation assistance and diaspora support. Customers submit service-specific requests and follow progress; only assignments that involve collection or transport use courier dispatch and live route tracking.

The application has two principal runtime modes:

- **Connected mode:** Firebase Authentication identifies users; the Express API enforces roles and reads/writes application data in MySQL.
- **Demo mode:** When the frontend Firebase API key is absent or is a placeholder, the client uses mock identities and browser `localStorage` data. This mode does not provide production authentication or persist data to MySQL.

The login screen includes demo shortcuts. In demo mode the client derives a mock role from the email and does not authenticate the password with Firebase. Demo accounts and data are only for UI exploration.

## 2. Roles and capabilities

| Role | Main capabilities |
| --- | --- |
| Customer (`user`) | Create a profile, submit service-specific requests, view own requests, use private Front Desk and assigned Rider chats, view permitted delivery tracking, and confirm a delivery as complete. |
| Front desk employee (`employee`) | Review incoming requests, reply to clients in private Front Desk chats, privately message admins on task-specific internal channels, start coordination for non-delivery services, assign riders to transport requests, and track active delivery routes. |
| Rider (`rider`) | View assigned deliveries, privately message clients and admins on separate channels for assigned orders, accept and progress work, set availability, and share GPS while in transit. |
| Administrator (`admin`) | Manage orders, dispatch, users and roles, front desk/rider profiles, services and prices, contact messages, and staff activity; use internal chats with front desk and assigned riders without access to client-facing chats. |

The frontend redirects users to role-appropriate portals, but the API also checks the Firebase token and the role stored in MySQL. Client-side route protection is not the authorization boundary.

## 3. Architecture

```text
React browser application
  ├─ Firebase Authentication (identity and sign-in)
  └─ Express JSON API
       ├─ MySQL (profiles, orders, services, staff, messages, audit data)
       ├─ Firebase Admin SDK (token validation and staff login provisioning)
       └─ SMTP/Gmail (notifications and password setup links)
```

- **Frontend:** React 19, React Router, Vite, CSS, Tailwind utilities, Radix Select, Lucide icons, and Framer Motion.
- **Backend:** Express 4 in `server.js`, with Joi validation, Helmet headers, rate limiting, `mysql2`, Firebase Admin, and Nodemailer.
- **Authentication:** Firebase Authentication provides identity. MySQL `users` rows provide the application's role and profile information.
- **Account identity:** Self-service profile email must match the email claim in the verified Firebase ID token; staff API access also requires the stored staff email to match that identity.
- **Legacy pages:** Old `.html` login, registration, and dashboard paths redirect to the protected React app. Legacy client-side Firestore scripts have been removed.
- **Persistence:** MySQL stores operational application data. Demo mode stores sample data in browser storage instead.
- **Maps:** Delivery route and location views use browser geolocation and Google Maps embeds/directions.
- **Deployment:** The root Vite build writes to `dist/`. Express serves `dist/` when present, otherwise `public/`. `api/index.js` exports the Express app for Vercel.

In development, Vite on port `5173` proxies `/api` and `/js/env-config.js` to Express on port `3000`. For the complete connected application, both processes must be running.

## 4. Repository layout

```text
.
├─ api/index.js                  Vercel entry point; exports the Express app
├─ database/schema.sql           Canonical MySQL CREATE TABLE statements
├─ docs/
│  ├─ PROJECT_DOCUMENTATION.md   This guide
│  └─ SRS.md                     Requirements and acceptance criteria
├─ public/                       Static images, CSS, legacy HTML/JS assets
├─ src/
│  ├─ App.jsx                    React route table and global page layout
│  ├─ context/AuthContext.jsx    Authentication, profile, and staff session state
│  ├─ components/                Shared navigation, maps, forms, and UI
│  ├─ pages/                     Public pages and role-specific portals
│  ├─ lib/dbHelper.js            Frontend API and demo-mode data helpers
│  ├─ lib/serviceWorkflows.js    Shared service intake, location and handling definitions
│  ├─ lib/runtimeMode.js         Demo-mode selection
│  └─ firebaseConfig.js          Firebase client initialization
├─ server.js                     Express API, DB initialization, auth, mail
├─ index.html                    Vite/React entry document
├─ vite.config.js                Dev proxy and build configuration
├─ vercel.json                   Vercel rewrites and function file inclusion
├─ package.json                  Root application scripts and dependencies
└─ .env                          Local secrets/configuration; ignored by Git
```

`dist/` is generated build output, not the source of truth. `public/` includes assets and older standalone HTML/JavaScript pages; the current main application routes and screens are implemented under `src/`.

## 5. Frontend routes and screens

The route table is in `src/App.jsx`. Portals are rendered without the public header/footer and are guarded by `ProtectedRoute`.

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Marketing home page, service overview, and testimonials. |
| `/about` | Public | Company information, values, and FAQ. |
| `/services` | Public | Service catalogue and descriptions. |
| `/contact` | Public | Contact and quote enquiry form. |
| `/testimonials` | Public | Publicly approved customer testimonials and submission entry point. |
| `/privacy`, `/terms` | Public | Legal pages. |
| `/login`, `/signup`, `/logout` | Public entry points | Sign in, create a customer account, and sign out. |
| `/book-now` | Public page; sign-in required to submit | Standalone service request form with category-specific intake. |
| `/dashboard` | Customer | Customer order tracking, map, booking, history, private Front Desk and assigned Rider chats, and account settings. |
| `/employee` | Front desk employee | Desk overview, incoming orders, private client and Admin chats, rider dispatch, delivery tracking, and account settings. |
| `/rider` | Rider | Rider dashboard, assigned deliveries, separate private client and Admin chats, route/live map, completed work, and account settings. |
| `/admin` | Administrator | Operations overview, orders, dispatch, tracking, services, staff, activity log, users, internal task chats, contact enquiries, and account settings. |
| `/foundation` | Public redirect | Redirects to the foundation section on `/about`. |

### Customer dashboard

The dashboard opens on Request a Service, followed by Active Requests, Delivery Map, Request History, and Settings. Settings lets the signed-in customer update their name, phone, address, profile photo, and password. Booking uses service-specific intake fields and handling steps. Pickup and destination are required only for parcel services or when a request explicitly includes transport; property, site, documentation, corporate and diaspora coordination use the relevant service location and details instead. The location button can request the browser's current location after a user click; coordinates are sent to OpenStreetMap Nominatim for a readable place name. Quotes are confirmed after review; the current API has no payment processor or payment record.

### Front desk portal

The front desk portal refreshes its requests and team roster periodically. Employees can start coordination on non-delivery requests, dispatch an available rider only for transport requests, and view delivery routes and GPS updates. Its Settings view provides the signed-in employee's own profile and password controls.

### Rider portal

The rider portal includes My Day, My Deliveries, Route & Live Map, Completed, and Settings. A rider can switch between on-duty and off-duty when a linked profile is available. The portal uses the signed-in email to resolve the rider's staff profile.

### Administrator portal

The admin portal has the following sections:

- **Operations Overview:** high-level work summary.
- **Orders Management:** search/filter, inspect, update, assign, and delete orders.
- **Rider Dispatch:** queue of work awaiting dispatch.
- **Delivery Tracking:** current delivery map and location.
- **Services & Pricing:** design service offerings with fixed, starting, or quote-based pricing; custom customer booking questions; location requirements; and ordered handling steps. The same saved workflow drives customer booking validation and is shown to staff managing a request.
- **Front Desk & Riders:** create/edit/delete staff profiles, enter a rider's free-text vehicle type or model, and send password setup links.
- **Staff Activity Log:** staff sign-ins, duty changes, delivery activity, timestamps, and durations.
- **Clients & System Users:** view accounts and change roles.
- **Chat Forum:** customers have separate Front Desk and assigned Rider channels. Employees and riders can open a private direct chat with Admin. Admins can also start private one-to-one chats from each staff roster row; these are separate from task chats. Task channels remain role-restricted, and admins cannot access client-facing chats.
- **Contact Inquiries:** review, update, publish eligible testimonials, and delete messages.
- **Settings:** update the administrator's own profile, photo, and password.

## 6. Main workflows

### Customer account and booking

1. A customer registers through Firebase Authentication.
2. The client sends the Firebase UID, email, and profile fields to `POST /api/users`; the server only accepts a profile for the authenticated UID.
3. Signed-in users can update their name, phone, and address in their portal's Settings view. Staff profile name and phone changes are also synchronized to the staff roster.
4. Users can change their profile photo from Settings (or the client dashboard sidebar); it is resized in the browser and stored in MySQL.
5. Password changes reauthenticate with Firebase; non-password sign-in providers receive a Firebase password-reset email option. Passwords are never stored in MySQL.
6. On sign-in, the client fetches the profile and routes the user to the portal matching the MySQL role.
7. The customer selects a service, reviews its price style and handling steps, and completes the admin-designed intake fields.
8. The server validates the service-specific details and route requirement, then writes the request and its JSON `service_details` to `orders` with `Pending Assignment`.
9. Coordination-only requests are reviewed and progressed by front desk staff without courier assignment or delivery tracking.
10. Requests that require collection or transport include pickup and destination locations and can be dispatched to a rider.
11. The customer can track request status, chat privately with the front desk, and use a separate Rider chat after assignment. Customers can confirm completion while a transport request is out for delivery.

### Staff provisioning

1. An administrator creates a front desk or rider profile, including email, type, status, Ghana Card number, and an optional JPEG, PNG, or WebP profile photo. Rider vehicle type/model is a free-text field. Ghana Card numbers are stored as `GHA-123456789-0`; input may omit separators or include spaces and is normalized before saving. The photo source menu can open a live camera preview for taking a picture or a file picker for uploading one.
2. The server creates or associates a Firebase Auth login, writes the application profile in `users` and the staff record in `riders`, and emails a Firebase password setup link.
3. Passwords are not stored in MySQL. The admin can send another setup link from the staff edit workflow.
4. The profile photo is resized in the browser and stored in MySQL. Admins can view it when editing a staff record; the signed-in employee or rider can view their own photo in their portal.
5. Staff email and type are locked during profile edits to prevent an account/profile role mismatch.

### Order lifecycle

Typical status values include `Pending Assignment`, `Order Ready`, `Assigned`, `Accepted`, `Out for Delivery`, `Completed`, and `Rejected`. `Assigned` can represent a coordination request being actively handled; courier-only statuses and rider assignment are restricted to requests with a pickup and destination.

- An employee dispatches a rider and normally sets the order to `Order Ready`.
- Administrators can use the order-management and approve/reject actions.
- A rider can accept assigned work, start it, and complete it. The API checks rider assignment and allowed transitions.
- A customer may only mark their own order complete when it is `Out for Delivery`.
- Changes to order status or assignment can generate staff activity records.

### GPS and chat

- The rider must grant browser location permission. The client samples GPS via the browser Geolocation API and uploads no more often than every 15 seconds while the order is out for delivery.
- Authorized clients/staff poll location approximately every 10 seconds. A location timestamp is treated as fresh for 60 seconds by the UI.
- The server only accepts location changes from the rider linked to the active assignment and returns no coordinates after transit ends.
- Chat uses separate per-order client-facing Front Desk and Rider channels, plus staff-only Admin–Front Desk and Admin–Rider channels. It also provides direct one-to-one Admin chats tied to an individual staff profile rather than a task. Clients can access their Front Desk chat and, after assignment, their Rider chat. Employees can access client Front Desk chats and Admin conversations. Riders can access client and Admin task chats only for their assigned orders, and their direct Admin chat. Admins can access internal staff chats only, never client-facing conversations.
- Existing courier messages are migrated to the Rider channel; other legacy messages remain in the Front Desk channel.
- Chat messages are limited to 2,000 characters. The server checks channel and order access and derives sender role from the authenticated account.

### Staff audit

Employee and rider sessions are recorded with a browser session identifier. The client heartbeats every minute; the server treats a session with no heartbeat for five minutes as stale. Activity records also include duty changes, assignments, and rider delivery transitions. The admin activity endpoint returns up to the latest 500 records.

### Enquiries and testimonials

Contact submissions are validated and saved in MySQL. Standard enquiries require SMTP configuration so notification email can be sent. A testimonial can be saved without SMTP; public testimonial retrieval includes only published entries with recorded consent.

## 7. Backend API reference

All paths below are relative to the application origin. Protected endpoints require `Authorization: Bearer <Firebase ID token>`. Roles are checked against the MySQL user profile.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /js/env-config.js` | Public | Exposes only the public `VITE_FIREBASE_*` client configuration for legacy static assets. |
| `POST /api/users` | Signed-in user | Create/update the caller's own profile. |
| `PUT /api/users/:uid/profile` | Matching signed-in user | Update the caller's name, phone, and address; staff name/phone are synchronized to the roster. |
| `GET /api/users/:uid` | Self or admin | Read one profile. |
| `GET /api/users/:uid/profile-picture` | Self or admin | Read a stored account profile photo. |
| `PUT /api/users/:uid/profile-picture` | Matching signed-in user | Add or replace the caller's profile photo. |
| `GET /api/users` | Admin | List profiles. |
| `PUT /api/users/:uid/role` | Admin | Change a user's application role. |
| `POST /api/location/reverse` | Public, user initiated | Convert browser coordinates to a place name using OpenStreetMap Nominatim; requests are rate limited and cached. |
| `GET /api/services` | Public | Read the catalogue, pricing mode, and saved customer-form/location/handling workflow configuration. |
| `POST /api/services` | Admin | Create/update a service and its validated pricing and workflow configuration. |
| `DELETE /api/services/:id` | Admin | Delete a service. |
| `GET /api/orders` | Signed-in user | List orders according to role: customer-owned, rider-assigned, or staff-wide. |
| `POST /api/orders` | Customer or admin | Create an order. |
| `PUT /api/orders/:id` | Signed-in user | Update order fields permitted for the caller's role; includes rider transition and customer ownership checks. |
| `DELETE /api/orders/:id` | Admin | Delete an order. |
| `PUT /api/orders/:id/approve` | Admin | Assign/approve an order. |
| `PUT /api/orders/:id/reject` | Admin | Reject an order. |
| `GET /api/orders/:id/location` | Signed-in user with order access | Read a permitted active delivery location. |
| `PUT /api/orders/:id/location` | Assigned rider | Write validated GPS coordinates during transit. |
| `GET /api/orders/:orderId/messages?channel=frontdesk\|rider` | Client, front desk, or assigned rider as allowed per channel | Read a private order conversation. |
| `POST /api/orders/:orderId/messages` | Client, front desk, or assigned rider as allowed per channel | Send a private message; body includes `channel`. |
| `GET /api/riders` | Staff | List the roster; riders are restricted to their linked profile. |
| `POST /api/riders` | Admin | Create/update a rider or front desk profile and provision/invite a login when needed. |
| `GET /api/riders/:id/profile-picture` | Admin or matching staff account | Read the staff member's stored profile photo. |
| `PUT /api/riders/:id/availability` | Rider | Set own availability to `active` or `inactive`. |
| `POST /api/riders/:id/password-setup` | Admin | Send a Firebase password setup link. |
| `DELETE /api/riders/:id` | Admin | Delete a staff profile from the roster. |
| `GET /api/staff-activity-logs` | Admin | Read recent staff audit records. |
| `POST /api/staff-audit/sessions` | Employee or rider | Start an audit session. |
| `PUT /api/staff-audit/sessions/:sessionId` | Owning employee or rider | End an audit session. |
| `PUT /api/staff-audit/sessions/:sessionId/heartbeat` | Owning employee or rider | Refresh the session's last-seen timestamp. |
| `GET /api/contact-messages` | Admin | List enquiries/testimonials. |
| `POST /api/contact-messages` | Public | Submit a validated enquiry or testimonial. |
| `PUT /api/contact-messages/:id` | Admin | Update status; publishing requires an eligible testimonial and consent. |
| `DELETE /api/contact-messages/:id` | Admin | Delete a message. |
| `GET /api/testimonials` | Public | Read up to 50 published, consented testimonials. |

The frontend API helpers and demo-mode implementations are in `src/lib/dbHelper.js`. Validation for users, orders, services, and contact messages is defined in `server.js`.

## 8. MySQL data model

The standalone schema is [database/schema.sql](../database/schema.sql). Select/create the target database before running it; it creates tables, not the database itself. The application also runs this file's repeatable table statements at startup.

| Table | Contents |
| --- | --- |
| `users` | Firebase UID (primary key), email, role, name, phone, address, optional profile photo and MIME type, creation timestamp. |
| `services` | Service ID (primary key), title, badge, description, icon, base price, JSON bullets, JSON workflow configuration (pricing mode, booking questions, location rules and handling steps), creation timestamp. |
| `orders` | Order ID (primary key), service category, optional pickup/drop-off route, JSON service-specific details, instructions, urgency, client contact, user ID, status, optional rider and vehicle details, GPS coordinates/update time, creation timestamp. |
| `riders` | Staff ID (primary key), name, email, phone, vehicle/plate/color, availability status, staff type, Ghana Card number, optional profile photo and MIME type, creation timestamp. Both rider and front desk profiles are stored here. |
| `staff_activity_logs` | Auto-increment activity ID, staff identifiers/contact/type, event and summary, optional order reference, start/end/duration, unique session ID, and heartbeat timestamp. |
| `staff_chat_messages` | Message ID, staff profile ID, authenticated sender UID/type, text, and timestamp. Messages are private to admins and the individual staff member; deleting that staff profile cascades to its direct messages. |
| `contact_messages` | Contact identity, request, location/category/date/contact preference, privacy consent, rating, publication/read status, timestamp. |
| `chat_messages` | Message ID, order ID, channel (`frontdesk`, `rider`, `admin_frontdesk`, or `admin_rider`), body, sender identity/type, timestamp. Deleting an order cascades to its chat messages. |

The schema declares foreign keys from order chats to orders and direct staff chats to staff profiles; it does not declare foreign keys for user IDs or audit order IDs. Staff activity indexes are added by server initialization.

### Startup schema and seed behavior

- `CREATE TABLE IF NOT EXISTS` statements live in `database/schema.sql`.
- `server.js` checks and adds selected columns for older installations (including `orders.service_details`), migrates some legacy rider profile data, fills missing audit heartbeat values, and creates staff activity indexes.
- If the services table is empty, the server seeds the default service catalogue.
- If there are no admin-role rows, it inserts placeholder admin profile rows. This does **not** create Firebase Auth users; production administrator UIDs must correspond to real Firebase accounts.
- Schema initialization does not import historical PostgreSQL rows. Data transfer from another database is a separate, unimplemented migration task.

## 9. Configuration (`.env`)

Use the repository's root `.env` as the active local configuration. It is excluded from Git; do not paste secret values into source files or documentation. `.env.example` is not required by the running application.

| Variable | Required/use |
| --- | --- |
| `DATABASE_URL` | Required for connected mode. Must be a MySQL URL: `mysql://user:password@host:3306/database`. URL-encode reserved characters in credentials. The database must already exist. |
| `MYSQL_SSL` | Set to `true` to enable certificate-validated TLS for MySQL. Required for non-local database hosts; the server will refuse to start without it. |
| `MYSQL_CONNECTION_LIMIT` | Optional maximum MySQL connections per server instance; defaults to `10`. Set this with the database connection budget and expected instance count in mind. |
| `MYSQL_QUEUE_LIMIT` | Optional maximum queued MySQL requests per server instance; defaults to `100` to avoid an unbounded in-process queue. |
| `VITE_FIREBASE_API_KEY` | Required for real Firebase client authentication. If absent or a placeholder, the frontend enters demo mode. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase client configuration. |
| `VITE_FIREBASE_PROJECT_ID` | Firebase client project ID; also used by Firebase Admin if not taken from the service account. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase client configuration. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase client configuration. |
| `VITE_FIREBASE_APP_ID` | Firebase client configuration. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Optional server-side Firebase Admin service-account JSON. Application Default Credentials may be used instead. Never prefix this with `VITE_`. |
| `SMTP_USER`, `SMTP_PASS` | Gmail SMTP account and app password for notifications and staff setup emails. |
| `CONTACT_EMAIL` | Optional enquiry recipient; defaults to `info@runmyerrandgh.com`. |
| `APP_URL` | Optional allowed return URL for Firebase password setup; defaults to the production site URL. Add the origin to Firebase Auth's authorized domains. |
| `PORT` | Optional Express port; defaults to `3000`. |
| `NODE_ENV` | Set to `production` in production to suppress stack traces in generic API error responses. |
| `VERCEL` | Set by Vercel; prevents Express from opening its own listener. |

`VITE_*` values are public client configuration and can be embedded in the built JavaScript. They are not a place for database or Firebase Admin secrets. Restart the Vite/server process after editing `.env`; rebuild the frontend after changing `VITE_*` configuration for a production build.

## 10. Local development and build

Use the root project directory and a Node.js/npm installation compatible with the lockfile.

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Configure `.env` with MySQL and Firebase values. Create the target MySQL database first. For Firebase, enable the sign-in provider used by the app and configure Firebase Admin credentials for server-side token verification and account provisioning.

3. Start the API server in one terminal:

   ```powershell
   npm start
   ```

   The server defaults to `http://localhost:3000`.

4. Start Vite in another terminal:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:5173`. Vite proxies API and environment-config requests to port `3000`.

5. Create a production client build:

   ```powershell
   npm run build
   ```

   The output is `dist/`. Start Express with `npm start` to serve the built client and API together.

Other root scripts:

- `npm test`: runs the service-workflow validation tests with Node's built-in test runner.
- `npm run preview`: Vite static preview of the built frontend; it is not the Express API server.

The server begins its HTTP listener independently of asynchronous database initialization. Check server logs for MySQL connection/schema initialization errors before relying on database-backed screens.

## 11. Deployment

### Vercel

- `api/index.js` imports and exports the Express app.
- `VERCEL` prevents the app from creating a long-running listener.
- `vercel.json` sends API requests to the API function, rewrites client routes to `index.html`, and includes `database/schema.sql` in the function bundle.
- Configure all required environment values in the Vercel project settings. Do not upload `.env` to source control.
- Set `MYSQL_SSL=true` and configure MySQL network access/TLS for the deployment environment. The server validates the TLS certificate and refuses connections to non-local database hosts when TLS is disabled.

### Traditional Node host

- Install dependencies, configure `.env`/host secrets, and make the MySQL database available.
- Run `npm run build`, then run `npm start` with `NODE_ENV=production`.
- Allow inbound web traffic to the configured `PORT`; database connectivity is outbound from the app host.
- Use a process manager or hosting platform to restart the server on failure. Set up MySQL backups separately.

### Database setup or inspection

Open `database/schema.sql` in MySQL Workbench or another MySQL client, select the target database, then execute it to create the tables. The server executes the same schema during startup and also performs incremental legacy-column updates and seed steps. Running the SQL file alone does not seed services/admin profiles or transfer old PostgreSQL data.

## 12. Security and operational behavior

- Helmet sets HTTP security headers and a Content Security Policy; the policy permits the Google Maps frames required by delivery maps.
- The API validates selected request bodies with Joi and checks Firebase bearer tokens and database roles.
- General API rate limiting is configured at 100 requests per 15 minutes; sensitive endpoints, authentication attempts, contact submissions, and location updates use additional limits.
- MySQL connection pools and in-memory rate-limit stores are per server instance. Multi-instance production deployments need a shared rate-limit store and a total database connection budget; these settings alone do not establish capacity for a particular concurrent-user target.
- JSON and URL-encoded request bodies are limited to 10 MB.
- Staff photos are restricted to JPEG, PNG, or WebP, capped at 1 MB after browser processing, and served only to admins or the staff account matching the profile email.
- Staff setup uses Firebase password reset links. Passwords are not stored in MySQL.
- SMTP notifications are escaped where user content is embedded in HTML.
- Location sharing requires browser permission and should be used over HTTPS outside localhost.
- MySQL connection secrets and Firebase Admin credentials must remain server-side.

## 13. Testing and verification

Run the automated workflow tests and baseline checks with:

```powershell
npm test
node --check server.js
npm run build
```

The workflow tests cover service-specific required fields, route requirements, and location validation. The syntax check and build do not prove that Firebase, SMTP, Vercel, or a live MySQL deployment is configured correctly. Database integration must be tested against a disposable or designated MySQL database with valid credentials.

## 14. Known implementation boundaries

- PostgreSQL data is not automatically transferred to MySQL. Plan and validate a separate data export/import before replacing a live database.
- Booking requests currently do not support file uploads.
- There is no payment provider or payment transaction table.
- Admin deletion of a rider/staff row does not itself revoke the linked Firebase Auth account or remove its `users` row; handle account deprovisioning separately.
- Admin profile seeds are not Firebase account credentials and should be reconciled with real Firebase UIDs.
- Demo-mode credentials and mock records are not suitable for real users or testing server authorization.
- The standalone legacy pages in `public/` are not the source of truth for current React route behavior.

## 15. Troubleshooting

| Symptom | Checks |
| --- | --- |
| API returns database errors | Confirm `DATABASE_URL` uses `mysql://`, the database exists, the host allows connections, and the server logs show successful schema initialization. |
| UI behaves as demo mode | Confirm `VITE_FIREBASE_API_KEY` is a real project key, then restart Vite or rebuild the frontend. |
| Firebase login works but account has no portal role | Check Firebase Admin configuration and the matching UID/role row in MySQL `users`. |
| Staff setup email is not sent | Confirm Gmail SMTP `SMTP_USER`/`SMTP_PASS`, Firebase Admin permissions, and `APP_URL` authorized domain. |
| GPS is unavailable | Grant location permission, use a supported browser, and use HTTPS outside localhost. |
| Vite page cannot reach API | Start `npm start` on port `3000`; verify Vite proxy configuration in `vite.config.js`. |
| Old UI appears after a change | Rebuild with `npm run build` and restart Express; it serves `dist/` when the directory exists. |

## 16. Related files

- [Requirements specification](./SRS.md)
- [MySQL schema](../database/schema.sql)
- [Application routes](../src/App.jsx)
- [Authentication context](../src/context/AuthContext.jsx)
- [Frontend data/API helpers](../src/lib/dbHelper.js)
- [Vite configuration](../vite.config.js)
- [Express server](../server.js)
- [Vercel API entry point](../api/index.js)
