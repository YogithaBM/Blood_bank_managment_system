# Online Blood Bank Management System (SDF assignment prototype)

Next.js 14 + React 18 + TypeScript. No database server: data is saved in `data/db.json` (created on first run with fictional demo data).

## Run
1. Install Node.js 20 or newer
2. `npm install`
3. `npm run dev`  then open http://localhost:3000
4. `npm test` runs the 37 automated test cases

## Using it
Pick a user from the "Signed in as" menu (top right): Donor, Hospital (two), Staff, Admin.
Each role sees different pages and the API enforces it (403 otherwise).
Admin > Dashboard > "Reset to demo data" restores the starting data.

## Structure
- `lib/models.ts`      classes + state machines (User, Donor, Staff, Admin, Hospital, BloodUnit, Donation, BloodRequest)
- `lib/inventory.ts`   InventoryService: eligibility, compatibility matching, FEFO, priority queue, expiry
- `lib/database.ts`, `lib/store.ts`, `lib/seed.ts`  persistence and demo data
- `app/api/*`          REST API routes with role checks
- `app/*/page.tsx`     React pages
- `tests/`             test cases TC01-TC37
