# Urban Advertising CRM

**Urban Advertising CRM** is a web-based customer relationship management system designed to help advertising businesses manage their operations, business relationships, clients, partners, employees, and grant opportunities in one place.

The platform provides role-based access, business management, data importing, communication tools, and an AI-powered Grant Assistant.

## Live Demo

- **Application:** [https://urban-advertising-crm.netlify.app](https://urban-advertising-crm.netlify.app)

## Tech Stack

| Area           | Technologies             |
| -------------- | ------------------------ |
| Frontend       | React, Vite, JavaScript  |
| Backend        | Node.js, Express.js      |
| Database       | MySQL                    |
| ORM            | Sequelize                |
| AI Integration | Google Gemini            |
| Deployment     | Netlify, Render, Railway |

## Key Features

- **User Management:** Role-based access for administrators, employees, clients, and partners.
- **Business Management:** Register, manage, and categorize businesses.
- **Data Import:** Import business records from Excel (`.xlsx`) and CSV files.
- **CRM:** Manage potential clients and business relationships.
- **Notifications:** Receive and manage system notifications.
- **Commission Management:** Manage and track partner commissions.
- **AI Grant Assistant:** AI-powered assistance for grant-related information using Google Gemini.
- **Multilingual Interface:** Albanian and English language support.
- **Dark and Light Mode:** Two interface themes with saved preferences.

## Demo Accounts

The following accounts are available for testing the online application.

| Role       | Email                     | Dashboard  |
| ---------- | ------------------------- | ---------- |
| Admin      | `admin@urban.example`     | `/crm`     |
| Employee   | `employee@urban.example`  | `/crm`     |
| Employee 2 | `employee2@urban.example` | `/crm`     |
| Client     | `client@urban.example`    | `/client`  |
| Partner    | `partner@urban.example`   | `/partner` |

**Demo password:** `UrbanDemo2026!`

These accounts use fictional demonstration data and are intended for testing purposes.

## Requirements

- Node.js 20 or newer
- XAMPP MySQL running on port `3307`
- Existing MySQL database named `urban_advertising`

## Local Installation

### 1. Clone the repository

```bash
git clone https://github.com/triumfavdyli/urban-advertising-crm.git
cd urban-advertising-crm
```

### 2. Configure environment variables

Copy the example environment files:

- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env`

Configure the database connection and generate a `JWT_SECRET` in `server/.env`. Follow the instructions provided in the example file.

### 3. Install dependencies

In the `server/` directory:

```bash
npm install
```

In the `client/` directory:

```bash
npm install
```

### 4. Test the database connection

From `server/`:

```bash
npm run db:test
```

This checks the database connection without modifying existing data.

### 5. Run database migrations and seed data

```bash
npm run db:migrate
npm run db:seed
```

Migrations create the required tables without dropping or resetting existing data.

The seeder creates demonstration accounts and fictional CRM records. It refuses to run in production.

### 6. Start the application

Run the backend from `server/`:

```bash
npm run dev
```

Run the frontend from `client/`:

```bash
npm run dev
```

The application will be available at:

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend API: [http://localhost:5000/api](http://localhost:5000/api)

## Deployment

The production build always calls the API at `/api` on its own domain. Netlify forwards these requests to Render (`client/public/_redirects`), so the login cookie belongs to the website itself. Browsers that block third-party cookies, such as those on iPhones, reject it otherwise.

- `VITE_API_URL` is only used by `npm run dev`. Do not set it on Netlify.
- On Render, `CLIENT_URL` must be the exact address of the website and `NODE_ENV` must be `production`.
- If the address of the backend changes, update `client/public/_redirects`.
- On Render, `DB_SSL_CA` must contain the CA certificate of the Railway database, including the `BEGIN` and `END` lines. Connections to a remote database are always encrypted and verified against it. Read it from the Railway MySQL service with `railway ssh`, then `cat /var/lib/mysql/ca.pem`. Never copy `ca-key.pem` or other `-key.pem` files. Rebuilding the database volume creates a new CA.
- On Render, set the health check path to `/api/health`. It answers `503` while the database is unavailable, so a version that cannot reach the database does not replace a working one.

## AI Grant Assistant

The AI Grant Assistant integrates with Google Gemini.

To enable it:

1. Create an API key at [https://aistudio.google.com/api-keys](https://aistudio.google.com/api-keys).
2. Add the key as `GEMINI_API_KEY` in `server/.env`.
3. Restart the backend.

The API key must remain on the backend and should never be exposed in frontend environment variables or committed to GitHub.

Without an API key, the rest of the CRM remains functional.

## Language and Theme

The application supports Albanian and English.

- Translation files: `client/src/i18n/sq.js` and `client/src/i18n/en.js`
- Theme configuration: `client/src/index.css`

Albanian and Light Mode are the defaults. User preferences are saved in the browser.

## Business Import

Administrators and employees can import multiple businesses through Excel (`.xlsx`) or CSV files.

- Supports up to 1,000 rows per file.
- Recognizes column names in Albanian and English.
- Automatically identifies supported categories and values.
- Detects duplicate registration numbers.
- Displays valid, duplicate, and invalid rows before saving.
- Existing businesses are not modified during import.

An example import file is available at `client/tests/test_business_import.xlsx`.

## File Storage

Uploaded documents are stored in `server/storage/`.

This directory is excluded from Git and is not part of the database. Include it separately when creating backups.

## Tests

### Backend

```bash
npm test
```

### Frontend

```bash
npm test
npm run lint
npm run build
```

Backend tests use the configured database and remove only the records they create.

---

**Note:** Urban Advertising CRM is an independently developed project. The online demo is provided for evaluation and demonstration purposes.
