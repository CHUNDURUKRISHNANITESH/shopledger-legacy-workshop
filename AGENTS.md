# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves the browser UI, mounts the API, and handles printable invoices. `config.js` holds shop details, GST slabs, inventory defaults, and coupon rules.
- `routes/` contains the product, order, customer, and report routers. Put reusable business rules in `lib/`, which owns pricing, inventory, Khata credit, invoices, and persistence.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` form the browser UI. The app reads and writes the tracked `data/db.json` file.

## Local Development

- `npm install` installs the Express and body-parser dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to override the default. The static UI has no build step.
- `npm test` is a placeholder that exits with an error. For a quick JavaScript syntax check, run `node --check routes/orders.js` or substitute the file you changed.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Match the existing CommonJS modules, camelCase identifiers, and lowercase filenames such as `lib/pricing.js`. Keep HTTP handling in routers and reuse existing helpers for totals and stock calculations. The repository configures no formatter or linter.

## Testing Changes

Run the suite with `node --test`. For checkout changes, compare the cart preview, saved order, and printed invoice. For inventory or Khata changes, verify stock and balances after both placement and cancellation.

## Workshop Rules

1. Keep `data/db.json` unchanged. Use in-memory fixtures in tests and a disposable project copy for manual checks.
2. Use Node's built-in `node:test` and `node:assert/strict` without adding dependencies.
3. Characterize existing behavior first, then demonstrate a failing regression test. Keep the fix scoped to the ticket and the affected modules.
4. Run the full test suite and review the diff before committing. Exclude `package-lock.json`, `node_modules/`, secrets, and unrelated changes.

## Commits and Pull Requests

Git history uses short, lowercase subjects describing the change, such as `customer khata credit ledger and order cancellation`. Keep pull requests focused. Describe the behavior change, report what you verified, link the relevant issue if there is one, and include screenshots for visible UI changes. Keep incidental datastore changes and real customer information out of commits.
