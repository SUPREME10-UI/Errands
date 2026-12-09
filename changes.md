# Summary of Changes Made

Here is a plain-language summary of everything we improved in the **Run My Errand** project.

---

## 1. Made the Code Easier to Manage and Grow

Before these changes, a few files had grown very large (some over 2,600–3,200 lines), making it hard to find things or safely make updates. We broke them into smaller, organized files:

* **Backend Server (`server.js` → `server/` folder):** Split the single huge server file into neat folders for database setup, login/security checks, email sending, location lookup, and separate route files for orders, users, riders, chats, services, and contact messages.
* **Frontend Data Helpers (`src/lib/dbHelper.js` → `src/lib/api/` folder):** Split the data-fetching code into separate files by topic (orders, riders, users, services, chats, contacts, and staff logs) so each area is easy to maintain.
* **Admin Portal (`src/pages/Admin.jsx` → `src/components/admin/`):** Broke the massive Admin page into separate components for each tab (Overview, Orders, Dispatch, Tracking, Services, Employees, Audit Logs, Users, and Contact Inquiries). Also fixed a bug where submitting a testimonial from the Admin page could crash because `auth` wasn't imported.
* **Customer Dashboard (`src/pages/Dashboard.jsx` → `src/components/dashboard/`):** Pulled out the 4-step booking form, delivery map view, request history, and feedback modal into their own clean components.

---

## 2. Cleaned Up Unused Files & Added Helpful Admin Tools

* **Removed old unused files:**
  * Deleted old static HTML pages from `public/` (`admin.html`, `dashboard.html`, `login.html`, etc.) that were left over from an earlier version and could clash with the React app.
  * Deleted the unused `dataconnect/` folder (since the app uses MySQL).
  * Deleted `bun.lock` so the project uses one package manager (`npm`) consistently.
* **Fixed mobile visitors being kicked to Login:** On phones, visiting the homepage (`/`) used to automatically redirect visitors straight to the login screen. Now mobile visitors can see the homepage normally.
* **Added two helpful command-line tools (in `scripts/`):**
  * `npm run db:migrate` — Sets up or updates the database tables on demand.
  * `npm run create-admin -- <email> [name]` — Properly creates or links a real admin account in both Firebase and the database (replacing the old fake seeded admin rows that couldn't actually log in).
* **Added more automated tests:** Added new tests in `test/serverHelpers.test.js` covering text safety, name formatting, and profile picture checks (28 tests total, all passing).

---

## 3. Fixed Security Flaws

* **Stopped unreviewed testimonials from going live automatically:** Previously, anyone on the internet could submit a "Client testimonial" and it would immediately appear on the public website. Now all testimonials are saved as unread and wait for an admin to approve and publish them.
* **Tightened login & identity checks everywhere:** Made sure live delivery location endpoints, profile updates, and profile picture uploads all verify that the logged-in user's account matches their verified Firebase login.
* **Protected the location lookup endpoint:** Required users to be signed in before using the "Use my current location" lookup, so strangers cannot spam the map service and get the app blocked.
* **Hid internal server error details in production:** Stopped order endpoints from sending raw database error messages back to the browser.
* **Added strict checks on order updates:** Added input validation so order statuses and rider details can only be set to valid, allowed values.
* **Prevented accidental Demo Mode in live builds:** If Firebase keys are ever missing in a production deployment, the app will no longer silently fall back to fake demo logins.
* **Stopped accidental admin lockout & added audit logs:** Prevented removing the last remaining admin account, and started logging admin role changes and order/message deletions in the activity log.
* **Used harder-to-guess IDs:** Switched new orders, chat messages, contact messages, and rider profiles from timestamp IDs to random unique IDs.
* **Improved server security headers & proxy handling:** Added `trust proxy` so rate limits track real visitor IPs on Vercel, and updated Content Security Policy rules so Firebase, fonts, and maps work safely.

---

## 4. UI & User Experience Improvements

* **Added Sign In / My Dashboard to the Header (`src/components/Header.jsx`):** Returning clients and staff now have a direct **Sign In** button in the top bar (which automatically turns into **My Dashboard** pointing to their role's portal once signed in).
* **Improved Mobile Menu Accessibility (`src/components/Header.jsx`, `public/css/main.css`):** Changed the mobile menu icon into a proper accessible `<button>`, added a dimmed backdrop overlay that closes the menu on tap, prevented background scrolling while open, and added `Escape` key support.
* **Made the Splash Screen Faster & Once-Per-Session (`src/components/Splash.jsx`):** The animated loading screen now shows only once per browser session (instead of blocking every refresh) and respects reduced-motion accessibility settings.
* **Clearer Booking Step Label (`src/components/dashboard/BookingWizardTab.jsx`):** Step 2 of the booking wizard now says **Route** for delivery services and **Scope** for non-delivery services (such as property management or document support).
* **Smoother Hero Carousel (`src/pages/Home.jsx`):** The homepage hero slideshow now pauses automatically when hovered or focused and respects reduced-motion preferences.

---

## 5. Switched All App Data from MySQL to Firebase Cloud Firestore

* **Removed MySQL completely (`package.json`, `vercel.json`, `server/`):** The app no longer needs a local or cloud MySQL server or `DATABASE_URL`.
* **Moved all 8 data collections to Firebase Cloud Firestore (`server/config/firebase.js`, `server/config/db.js`, `server/middleware/auth.js`, `server/routes/*`):**
  * `users`, `services`, `orders`, `riders`, `chat_messages`, `staff_chat_messages`, `contact_messages`, and `staff_activity_logs` are now stored in Firebase Cloud Firestore using `firebase-admin`.
  * Kept atomic transactions for order updates, live delivery location updates, and rider availability toggles.
  * Updated `npm run db:migrate` and `npm run create-admin` to work directly with Firestore.
