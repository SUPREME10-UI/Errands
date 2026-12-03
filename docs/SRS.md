# Software Requirements Specification

## 1. Purpose and scope

Run My Errand is a web application for customers to request service-specific assistance, front desk staff to coordinate assignments, riders to handle requests that require transport, and administrators to manage operations. RME's service categories include personal and lifestyle support, corporate and business support, property coordination, site and project support, documentation assistance, and diaspora support. This specification describes the current implementation and its operational constraints; unresolved business rules are listed at the end.

For setup instructions, application architecture, API routes, and operational guidance, see the [full project documentation](./PROJECT_DOCUMENTATION.md).

## 2. System context

- The client is a React single-page application built with Vite.
- The server is an Express API that serves the production client and provides authenticated application endpoints.
- MySQL is the application database. The server creates and incrementally updates its tables during startup.
- Firebase Authentication manages user sign-in. The server validates Firebase ID tokens and stores application roles and profile data in MySQL.
- SMTP is used for enquiry notifications and staff password setup invitations.

## 3. User roles

| Role | Main capabilities |
| --- | --- |
| Customer (`user`) | Manage own profile, submit service-specific requests, view permitted request details and chat, and confirm completed deliveries. |
| Front desk employee (`employee`) | Review incoming requests, coordinate non-delivery services, assign riders to transport requests, and use client and internal Admin chats. |
| Rider (`rider`) | View assigned deliveries, update permitted delivery statuses, share location while delivering, update availability, and use client and internal Admin chats for assigned orders. |
| Administrator (`admin`) | Manage users, staff, services, orders, contact messages, staff activity records, and internal staff chats without access to client-facing chats. |

Authorization is enforced by server-side role checks. A user must not gain elevated access solely by changing client-side data.

## 4. Functional requirements

### 4.1 Authentication and profiles

1. The system shall authenticate users through Firebase Authentication.
2. The system shall maintain a MySQL profile with a role for each application account.
3. Customers shall be able to create and update their own profile; administrators may perform administrative role management.
4. Administrators shall be able to create front desk and rider profiles with contact details, staff type, account status, and Ghana Card number.
5. On staff creation, the system shall link the staff profile to a Firebase login and send a password setup link by email. Passwords shall not be stored in or displayed by the application.
6. Editing a staff profile shall not change the email or staff role associated with its login.

### 4.2 Service requests

1. Customers shall select a service category and provide its relevant intake details, instructions, and timing preference.
2. Service categories shall explain their individual handling process, including scope review, approval, coordination and completion updates as applicable.
3. Pickup and destination shall be required only when the service includes collection or transport; property, site, documentation, business and diaspora coordination shall accept a relevant service location without requiring a delivery route.
4. The system shall persist service-specific details with the request and expose them to authorized front desk staff and administrators.
5. Administrators and employees shall view and manage requests; customers shall only access their own requests.
6. Administrators and employees shall only assign riders to requests that include a pickup and destination route.
7. Riders shall see assigned deliveries and make only permitted status transitions.
8. A customer shall be able to confirm a transport request as completed only while it is out for delivery.
9. The system shall retain request creation time and any delivery assignment details.

### 4.3 Delivery location and private messaging

1. A rider shall be able to share validated geographic coordinates only for an assigned order that is out for delivery.
2. Customers and authorized staff shall be able to view delivery location when permitted by their role and order relationship.
3. Each order shall have separate client-facing Front Desk and Rider channels and staff-only Admin–Front Desk and Admin–Rider channels.
4. A customer shall be able to chat with the front desk at any time and with the assigned rider only after assignment.
5. Front desk employees shall access client Front Desk chats and staff-only Admin chats; riders shall access client Rider chats and staff-only Admin chats only for their assigned orders.
6. Administrators shall access only staff-only Admin chats and shall not read client-facing Front Desk or Rider conversations.
7. The server shall enforce order/channel permissions and staff-profile participant authorization for every message read and send request.
8. The system shall stop exposing live location when the order is no longer out for delivery.
9. Administrators shall be able to start a private direct conversation with an individual Front Desk employee or Rider from the staff roster; only that staff member and administrators may access it.

### 4.4 Services and enquiries

1. Administrators shall create, update, and delete service catalogue entries.
2. The public client shall display available services.
3. Visitors shall submit contact enquiries and, where allowed, client testimonials.
4. Administrators shall review, update status, and delete contact messages.
5. Testimonials shall only be published when the message qualifies as a testimonial and publication consent is recorded.

### 4.5 Staff activity and audit

1. The system shall record staff sign-in and sign-out sessions, including start time, end time, and duration.
2. The system shall record staff activity related to delivery assignment, acceptance, start, completion, and rider availability changes.
3. The system shall associate each record with staff identity and, where relevant, an order.
4. Administrators shall be able to review recent staff activity records.
5. An active session without a recent heartbeat shall be shown as stale, and its duration shall be bounded by its most recent heartbeat.

## 5. Data requirements

The canonical MySQL table definitions are in `database/schema.sql`. The server applies these repeatable `CREATE TABLE IF NOT EXISTS` statements during startup, then runs incremental column/index updates and seeds in `server.js`.

The MySQL schema includes:

- `users`: Firebase UID, email, application role, and customer/staff profile fields.
- `services`: catalogue entries, pricing, and JSON bullet lists.
- `orders`: customer request, JSON service-specific details, optional transport route, assignment, status, and rider location.
- `riders`: rider and front desk staff profile details.
- `staff_activity_logs`: staff session and operational audit records.
- `contact_messages`: enquiries and testimonials.
- `chat_messages`: order messages separated into client-facing Front Desk and Rider channels and staff-only Admin–Front Desk and Admin–Rider channels.
- `staff_chat_messages`: direct messages between administrators and one individual staff profile, independent of an order.

Tables use InnoDB. The server may add supported legacy columns during startup. This schema initialization does not migrate records from a previous PostgreSQL database.

## 6. External interfaces and configuration

- Firebase client and Admin SDK configuration is required for authentication and staff account provisioning.
- `DATABASE_URL` must be a `mysql://` URL. Encode reserved URL characters in credentials.
- `MYSQL_SSL=true` enables certificate-validated TLS for the MySQL connection and is required for non-local database hosts.
- SMTP credentials are required for enquiry notifications and staff password setup emails.
- `APP_URL` configures the destination origin for Firebase password setup.

Never expose database credentials or Firebase Admin credentials in client-side `VITE_*` variables.

## 7. Non-functional requirements

1. The API shall validate user input and enforce authorization on the server.
2. Sensitive endpoints shall use rate limiting and security headers.
3. Staff passwords shall be set through Firebase's password reset flow and shall not be stored in plaintext.
4. Database writes that update an order and create its corresponding staff audit record shall be transactional.
5. The system shall report database connection and initialization failures in server logs.
6. The interface shall support mobile and desktop browser viewports.

## 8. Acceptance criteria

- A configured MySQL server can be reached using `DATABASE_URL`, and schema initialization completes.
- Customers can create orders and access only their own order information.
- Customers can submit category-specific requests without pickup/drop-off requirements for coordination-only work.
- Authorized staff can review the service-specific request details, and courier assignment is limited to transport requests.
- Administrators can manage services, staff, orders, and contact messages.
- Administrators and staff can exchange task-specific internal messages without exposing client-facing chats to administrators.
- Administrators can start private direct chats with individual Front Desk employees and Riders from their roster entries.
- A newly provisioned staff account receives a Firebase password setup email and can authenticate with its assigned role.
- Unauthorized role or ownership changes are rejected by the API.
- Rider delivery status and location actions are recorded and restricted to assigned work.
- Administrators can inspect staff sessions and operational activity with timestamps and durations.

## 9. Open decisions and migration notes

- Define the retention period and export requirements for staff audit records.
- Confirm production TLS settings and operational backup/restore procedures for MySQL.
- Define deployment-specific staff status and order transition policies.
- Existing PostgreSQL data is not automatically copied. Plan and verify a separate export/import before switching a production deployment; configure credentials through the deployment's secret manager, not source control.
