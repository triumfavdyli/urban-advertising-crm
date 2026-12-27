# Urban Advertising CRM

React + Vite frontend (`client/`), Express + Sequelize API (`server/`), MySQL via XAMPP.
Requirements and plan are in `docs/`.

## Requirements

- Node.js 20 or newer
- XAMPP MySQL running on port 3307 with the existing `urban_advertising` database

## Setup

1. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`.
   Then set `JWT_SECRET` in `server/.env`; the command to generate one is in the file.
2. Run `npm install` in `server/` and in `client/`.
3. In `server/`, run `npm run db:test` to check the database connection (read-only).
4. In `server/`, run `npm run db:migrate` to create the tables. It never drops or resets anything.
5. In `server/`, run `npm run db:seed` to create the demo accounts and fictional CRM records.

## AI Grant Assistant (optional)

The assistant uses Google Gemini. Set `GEMINI_API_KEY` in `server/.env` and restart the server. The
key is only used by the backend; never put it in `.env.example`, which is shared. Without a key, the
grant page shows a message and everything else works as usual.

The default model, `gemini-3.6-flash`, is available on the free tier. `GEMINI_MODEL` changes it; some
other models are paid only. On the free tier, Google may use the sent texts to improve its products.

## Run

Use two terminals:

| Folder | Command | URL |
|---|---|---|
| `server/` | `npm run dev` | http://localhost:5000/api/health |
| `client/` | `npm run dev` | http://localhost:5173 |

Uploaded documents are stored in `server/storage/`. This private folder is not part of the
database or of Git, so include it in backups.

## Language and theme

Every page has two buttons at the top right: `EN`/`SQ` for the language, and a moon or sun for Dark
or Light Mode. Albanian and Light Mode are the defaults. The choice is saved in the browser, so it
stays after a refresh, after logging out and after the next login.

- Texts are in `client/src/i18n/sq.js` and `client/src/i18n/en.js`. Add every text to both files.
- Colours of both themes are in `client/src/index.css`.

## Import businesses

Admins and employees can add many businesses at once from Excel (`.xlsx`) or CSV: Businesses → Import businesses. The columns must have names, such as `Emri i biznesit` or `Business name`; their order does not matter. Up to 1000 rows per file. An example is `client/tests/test_business_import.xlsx`.

Columns and values such as "E vogël" or "Rekomandim" are recognised automatically. An unknown size or employee stays empty, and an unknown status or source makes the row invalid. The page only asks for help if a required column cannot be found.

Before saving, the page shows which rows are ready, duplicate (same registration number) or invalid. Existing businesses are never changed.

## Demo accounts

For local demonstration only. The password is `DEMO_PASSWORD` from `server/.env`
(`UrbanDemo2026!` in the example file). The seeder refuses to run in production.

| Role | Email | Opens |
|---|---|---|
| Admin | `admin@urban.example` | `/crm` |
| Employee | `employee@urban.example` | `/crm` |
| Employee 2 | `employee2@urban.example` | `/crm` |
| Client | `client@urban.example` | `/client` |
| Partner | `partner@urban.example` | `/partner` |

Changing `DEMO_PASSWORD` later does not change accounts that already exist.

## Tests

- `server/`: `npm test`. Uses the configured database, and removes only the records it creates.
- `client/`: `npm test` (the Albanian and English texts, and reading and writing spreadsheets), `npm run lint` and `npm run build`.
