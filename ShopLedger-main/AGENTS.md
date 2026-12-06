# Repository Guidelines

## Project Structure & Module Organization

- `server.js` creates the Express app, serves `public/`, and mounts the API routers.
- `routes/` contains endpoint handlers; `lib/` contains business logic for orders, pricing, GST, inventory, coupons, Khata, invoices, dates, reports, and JSON storage.
- `config.js` holds shop and business settings. `data/db.json` is the local persistent dataset.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` form the browser UI. `docs/architecture.svg` diagrams the application.
- There is no test directory in the repository.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and serves the app on port 3000 by default; set `PORT` to choose another port.
- No build command is defined. `npm test` is currently a placeholder that exits with an error; do not treat it as a passing test suite.
- Dependencies must be installed before running the app. No install or runtime command is needed for documentation-only changes.

## Coding Style & Naming Conventions

- Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, and CommonJS `require`/`module.exports`.
- Use `camelCase` for functions and variables. Keep route paths lowercase and resource-oriented (for example, `/orders/:id/cancel`).
- Keep route handlers focused on HTTP input/output and place reusable business rules in `lib/`.
- No formatter or linter is configured; match nearby code and keep changes small and readable.

## Testing Guidelines

- No test framework or coverage requirement is configured. For behavior changes, add focused automated tests when introducing a test setup, and document manual checks until then.
- Do not claim `npm test` validates changes; its script intentionally reports that no tests are specified.

## Commits and Pull Requests

- Git history is unavailable in this checkout, so no repository-specific commit convention could be confirmed. Use clear messages such as `fix: reconcile invoice GST` or `docs: clarify local setup`.
- Pull requests should explain the user-visible change, list relevant checks and known gaps, link related work, and include screenshots for UI changes.

## Security & Data Notes

- Treat `data/db.json` as live application data; avoid overwriting it during development. Keep secrets out of source and review `config.js` before exposing the server beyond a trusted local environment.
