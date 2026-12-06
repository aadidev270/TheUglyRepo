# Bug report and verification log

Applicant name:  Aadidev Agarwal
Personal public repository:  https://github.com/aadidev270/TheUglyRepo
Setup/environment:  Node 22, `npm ci`, `npm start`, tests with `npm test`

## Summary

I checked the domain files in `src/domain/` against `SPEC.md` and `docs/API.md`. I started with the most critical parts — money (`pricing`), seats/waitlists (`booking`), input checks (`validation`), saving data (`storage`), and dashboard totals (`analytics`) — then fixed `catalog`, `inventory`, and `schedule`. All 8 fixed modules pass their tests and the full end-to-end HTTP tests. `telemetry.mjs` and two minor UI/edge issues were left unfixed and are listed under Known remaining issues.

## Fix 1 — Pricing calculations (`src/domain/pricing.mjs`)

- **Impact / priority:** High — every quote and booking price was wrong.
- **Reproduction steps:** Run `npm start`, open **Booking desk**, pick **Rovaris**, `2` seats, coupon `STELLAR10`, and click **Quote** (or run `pricing.taxAmount` with `[10000, 500]` in the Workbench).
- **Expected behaviour:** Per `SPEC.md` (Pricing): subtotal `50000`, discount `5000`, tax `2250`, total `47250` (`₹472.50`); `taxAmount(10000, 500)` returns `500`.
- **Actual behaviour before the fix:** `subtotal` added `unitPaise + quantity` (`25002`), `taxAmount(10000, 500)` returned `50000`, `totalDue` added discount instead of subtracting, and INR formatting was 10× too large.
- **Root cause:** Wrong math operators (`+` instead of `*` / `-`), wrong divisors (`1000`/`100`/`10` instead of `100`/`10000`/`100`), and off-by-one boundary checks (`>` instead of `>=`, `<=` instead of `<`).
- **Files changed:** `src/domain/pricing.mjs`, `tests/domain.test.mjs`
- **Fix:** Fixed `subtotal` (`*`), `discountAmount` (`/ 100`), `couponValid` (`>= minPaise`), `taxAmount` (`/ 10000`), `totalDue` (`- discountPaise`), `refundAmount` (`>= 48`), `splitCost` (`< remainder`), and `formatINR` (`/ 100`).
- **Verification:** `node --test tests/domain.test.mjs` passes all 8 tests; Booking desk quote returns `47250` (`₹472.50`).
- **Evidence:** `tests/domain.test.mjs` and ![Pricing test screenshot](screenshots/pricing.png)

## Fix 2 — Booking capacity, cancellation & waitlist (`src/domain/booking.mjs`)

- **Impact / priority:** High — broke seat counts, cancellations, duplicate checks, and waitlist promotion.
- **Reproduction steps:** Run `node --test tests/booking.test.mjs`, or cancel `b-101` on **Rovaris** in **Booking desk**.
- **Expected behaviour:** Per `SPEC.md` (Booking): only `confirmed` seats count as occupied (`7` on Rovaris); teams can fill exact remaining seats (`<=`); cancelling cancels only that booking ID; waitlist promotion subtracts seats cumulatively; active duplicates are blocked; remaining seats never go below `0`; `eventBookings` filters by `eventId`; `teamReady` checks all members accepted.
- **Actual behaviour before the fix:** Waitlisted seats counted as occupied (`7` instead of `4` in test fixture), exact-fit bookings (`12, 8, 4`) failed, `cancelBooking` cancelled every booking *except* the target ID, and `remainingSeats(12, 15)` returned `-3`.
- **Root cause:** Inverted checks (`!==` vs `===`, `=== 'cancelled'` vs `!== 'cancelled'`), wrong field (`booking.id` vs `booking.eventId`), `<` instead of `<=`, `some` instead of `every`, non-cumulative `remaining`, and missing `Math.max(0, ...)`.
- **Files changed:** `src/domain/booking.mjs`, `tests/booking.test.mjs`
- **Fix:** Updated all 8 functions in `src/domain/booking.mjs` to match `SPEC.md`.
- **Verification:** `node --test tests/booking.test.mjs` failed 4/8 before finishing the fix and passes 8/8 after; cancelling `b-101` now promotes `b-103`.
- **Evidence:** `tests/booking.test.mjs`, `tests/workflows.test.mjs`, and ![Booking test screenshot](screenshots/booking.png)

## Fix 3 — Input & email validation (`src/domain/validation.mjs`)

- **Impact / priority:** High — let fake domains like `a@evilvit.ac.in` and bad seat inputs like `"1e2"` pass.
- **Reproduction steps:** Run `node --test tests/validation.test.mjs` or test `validation.isVitEmail(["a@evilvit.ac.in"])` in Workbench.
- **Expected behaviour:** Per `SPEC.md` (Validation): trimmed lowercase emails, exact `vit.ac.in` / `vitstudent.ac.in` domain, `1..max` inclusive team size, digits-only seat numbers, `2 digits + 3 letters + 4 digits` registration number, case-insensitive member deduplication, longitude in `[-180, 180]`, and treating `0` and `false` as present fields.
- **Actual behaviour before the fix:** `tests/validation.test.mjs` failed 8/8: `normalizeEmail` kept spaces, `isVitEmail` accepted `*vit.ac.in` domains, `parseSeats("1e2")` returned `100`, `validTeamSize(4, 4)` returned `false`, and `requiredFields` treated `0` and `false` as missing.
- **Root cause:** Missing `.trim()` / `.toLowerCase()`, `endsWith` instead of exact domain equality, unanchored `/^\d+/` regex, `{3,4}` instead of `{4}`, longitude bounded to `[-90, 90]`, and `0`/`false` treated as empty.
- **Files changed:** `src/domain/validation.mjs`, `tests/validation.test.mjs`
- **Fix:** Fixed all 8 validation functions in `src/domain/validation.mjs`.
- **Verification:** `node --test tests/validation.test.mjs` went from 0/8 passing to 8/8 passing.
- **Evidence:** `tests/validation.test.mjs`, `tests/workflows.test.mjs`, and ![Validation test screenshot](screenshots/validation.png)

## Fix 4 — Event search, tags & pagination (`src/domain/catalog.mjs`)

- **Impact / priority:** Medium — Event explorer sorted backwards, skipped page 1, and failed multi-tag filtering.
- **Reproduction steps:** Run `node --test tests/catalog.test.mjs` or open **Event explorer**.
- **Expected behaviour:** Per `SPEC.md` (Catalog): case-insensitive search, match ALL selected tags, earliest event first, 1-based pagination, confirmed-only availability, closed at `closesAt`, case-insensitive trimmed ID lookup, and unique sorted tags.
- **Actual behaviour before the fix:** `tests/catalog.test.mjs` failed 6/8: `paginate(items, 1, 2)` returned `[3, 4]`, `sortByStart` sorted newest-first, `filterByTag` matched any tag (`some`), `availableEvents` counted waitlisted seats, and `distinctTags` had duplicates.
- **Root cause:** `page * size` instead of `(page - 1) * size`, reversed sort, `some` instead of `every`, `<= closesAt`, missing lowercase/trim on event fields, and missing `Set` deduplication.
- **Files changed:** `src/domain/catalog.mjs`, `tests/catalog.test.mjs`
- **Fix:** Fixed all 8 functions in `src/domain/catalog.mjs`.
- **Verification:** `node --test tests/catalog.test.mjs` went from 2/8 passing to 8/8 passing.
- **Evidence:** `tests/catalog.test.mjs` and ![Catalog test screenshot](screenshots/catalog.png)

## Fix 5 — Equipment inventory & BOM math (`src/domain/inventory.mjs`)

- **Impact / priority:** Medium — usable stock, reservations, restocks, and equipment costs were wrong.
- **Reproduction steps:** Run `node --test tests/inventory.test.mjs` or open **Equipment ledger** for **Rovaris** with `3` teams.
- **Expected behaviour:** Per `SPEC.md` (Inventory): `stock - reserved - damaged` (min `0`), additive `reserveItems` and `restock`, subtractive `releaseItems`, `<= threshold` for low stock, `perTeam * teams` for BOM, `every` requirement covered in `canFulfill`, and `unitPaise * quantity` for cost.
- **Actual behaviour before the fix:** `tests/inventory.test.mjs` failed 8/8: `availableQuantity` added damaged items (`35` instead of `29` motors), `reserveItems`/`restock` overwrote counts, `bomRequirements` added instead of multiplying (`7` instead of `12`), and `equipmentCost` returned `48000` instead of `306000`.
- **Root cause:** Wrong signs (`+` instead of `-`), overwriting instead of adding, `+` instead of `*`, `<` instead of `<=`, `some` instead of `every`, and missing `* req.quantity`.
- **Files changed:** `src/domain/inventory.mjs`, `tests/inventory.test.mjs`
- **Fix:** Fixed all 8 functions in `src/domain/inventory.mjs`.
- **Verification:** `node --test tests/inventory.test.mjs` went from 0/8 passing to 8/8 passing.
- **Evidence:** `tests/inventory.test.mjs` and ![Inventory test screenshot](screenshots/inventory.png)

## Fix 6 — Storage, snapshots & preferences (`src/domain/storage.mjs`)

- **Impact / priority:** High — broke snapshot parsing, v1 migration, record updates, saving blank preferences, and audit history.
- **Reproduction steps:** Run `node --test tests/storage.test.mjs`, or save **All events** (`""`) in **Overview → Preferences**.
- **Expected behaviour:** Per `SPEC.md` (Storage): reject arrays in `parseSnapshot`, migrate `quantity` to `seats`, let incoming fields win in `upsertById`, remove only target ID in `removeById`, `age < ttlMs`, keep `0` and `""` in `patchPreferences`, pick newest `updatedAt` (incoming wins ties), and keep the last `limit` audit entries.
- **Actual behaviour before the fix:** `tests/storage.test.mjs` failed 8/8: arrays passed `parseSnapshot`, `quantity` was ignored, old fields overwrote new ones, `removeById` deleted all other items, `patchPreferences` ignored `0` and `""`, and `retainAudit` kept the oldest entries.
- **Root cause:** Missing `!Array.isArray`, reversed spread/comparisons, truthy `if (patch[key])` check, and `slice(0, limit)` instead of `slice(-limit)`.
- **Files changed:** `src/domain/storage.mjs`, `tests/storage.test.mjs`
- **Fix:** Fixed all 8 functions in `src/domain/storage.mjs`.
- **Verification:** `node --test tests/storage.test.mjs` went from 0/8 passing to 8/8 passing.
- **Evidence:** `tests/storage.test.mjs` and ![Storage test screenshot](screenshots/storage.png)

## Fix 7 — Dashboard analytics & CSV export (`src/domain/analytics.mjs`)

- **Impact / priority:** High — Overview revenue, occupancy %, participant count, median, and CSV quotes were wrong.
- **Reproduction steps:** Run `node --test tests/analytics.test.mjs` or view **Overview**.
- **Expected behaviour:** Per `SPEC.md` (Analytics): confirmed-only `revenue`, `occupied / capacity` % (`58%` for `7/12`), distinct `uniqueParticipants`, group by `eventId`, clamped `0..100` completion %, numeric `median`, descending `topEvents`, and doubled `""` quotes in `csvCell`.
- **Actual behaviour before the fix:** `tests/analytics.test.mjs` failed 8/8: `revenue` counted cancelled bookings, `occupancyPercent(7, 12)` returned `171`, `median([10, 9, 100])` returned `100`, `topEvents` sorted lowest-first, and `groupByEvent` used `booking.id`.
- **Root cause:** Wrong status filter, flipped division (`capacity / occupied`), missing `Set`, wrong key, missing clamp, text-based `.sort()`, ascending sort, and missing `.replaceAll('"', '""')`.
- **Files changed:** `src/domain/analytics.mjs`, `tests/analytics.test.mjs`
- **Fix:** Fixed all 8 functions in `src/domain/analytics.mjs`.
- **Verification:** `node --test tests/analytics.test.mjs` went from 0/8 passing to 8/8 passing.
- **Evidence:** `tests/analytics.test.mjs`, `tests/workflows.test.mjs`, and ![Analytics test screenshot](screenshots/analytics.png)

## Fix 8 — Session schedule & time zones (`src/domain/schedule.mjs`)

- **Impact / priority:** Medium — Session planner showed durations in seconds, wrong day numbers, and false venue conflicts.
- **Reproduction steps:** Run `node --test tests/schedule.test.mjs` or open **Session planner**.
- **Expected behaviour:** Per `SPEC.md` (Schedule): adjacent sessions do not overlap (`<`), durations in minutes (`/ 60000`), sort by timestamp, conflicts only on same venue (`===`), round countdown up (`Math.ceil`), fit inside both window ends (`&&`), shift by `minutes * 60000`, and 1-based `Math.floor` day index.
- **Actual behaviour before the fix:** `tests/schedule.test.mjs` failed 8/8: adjacent sessions overlapped, `durationMinutes` returned `10800` (seconds) instead of `180` (minutes), `conflicts` flagged different venues, and `shiftSession` shifted by seconds.
- **Root cause:** `/ 1000` and `* 1000` instead of `60000`, `<=` vs `<`, string sort, `!==` vs `===`, `||` vs `&&`, and `floor`/`ceil` swapped.
- **Files changed:** `src/domain/schedule.mjs`, `tests/schedule.test.mjs`
- **Fix:** Fixed all 8 functions in `src/domain/schedule.mjs`.
- **Verification:** `node --test tests/schedule.test.mjs` went from 0/8 passing to 8/8 passing.
- **Evidence:** `tests/schedule.test.mjs` and ![Schedule test screenshot](screenshots/schedule.png)

## Regression checks

- `npm run check`: passed (`All JavaScript files parse.`).
- `npm test`: **88 / 88 tests passed** (`0 failed`), covering `smoke.test.mjs` (11 subtests), `preview.test.mjs` (5 subtests), `workflows.test.mjs` (5 subtests), and all 8 module unit test suites (64 tests).
- **Evidence:** ![Full npm test passing](screenshots/final.png)

## Known remaining issues

- **`src/domain/telemetry.mjs` (unfixed):** All 8 telemetry functions (`mean`, `peak`, `movingAverage`, `integrateDistance`, `batteryPercent`, `verticalVelocity`, `outliers`, `downsample`) used on the **Telemetry lab** tab still have bugs (e.g., `mean` divides by `length + 1`, `peak` uses `Math.min`). Left unfixed intentionally to focus on the core event, booking, inventory, and dashboard workflows.
- **`public/app.js` (Event explorer page size):** The Event explorer page size is hardcoded to `2` instead of using `preferences.pageSize`.
- **`src/services.mjs` (waitlist promotion quote):** When a waitlisted party is promoted on cancel, `quote()` runs without their original coupon (matches `docs/API.md` demo convention).

## Credits

- Starter codebase and specification by VIT-Stellar (`aaditgarg01/TheUglyRepo`).
- No external npm packages used (Node.js 22 built-ins only).
- AI assistants (Claude and Antigravity) were used for planning, generating unit/workflow test files, and reviewing fixes; all fixes were verified locally with `npm test`.
