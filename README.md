# Run My Errand

Run My Errand is a React/Vite web application with an Express API, Firebase Authentication, and MySQL persistence.

## Documentation

- [Full project documentation](docs/PROJECT_DOCUMENTATION.md)
- [Software Requirements Specification](docs/SRS.md)
- [MySQL database schema](database/schema.sql)

## Quick start

1. Install dependencies with `npm install`.
2. Configure the root `.env` with MySQL, Firebase, and any required SMTP settings. Do not commit `.env`.
3. Start the API with `npm start`.
4. In another terminal, start the Vite client with `npm run dev`, then open `http://localhost:5173`.

The root `.env` is the active configuration. The full guide documents all settings, routes, data tables, workflows, and deployment notes.
