# Audit Findings - Booking Flow & Rela Integration

## Identified Issues

### 1. BUG: Step 3 → Step 4 date selection not reset when hasStorage changes
When user selects "Nein" first (no storage), goes to step 4, picks a date, then goes back to step 3 and changes to "Ja" (storage), the selected date is NOT reset. The 72h rule should disable earlier dates, but the already-selected date remains. The `earliestStorageDate` is recalculated correctly, but `selectedDate` is not cleared.

**Fix:** Reset `selectedDate` and `selectedSlot` when `hasStorage` changes.

### 2. BUG: Rela lookup rate limit uses global key, not per-IP
The `relaLookup` public endpoint uses `checkRateLimit("rela_public_lookup", 10, 60_000)` - a single global key. This means ALL customers share the same 10 requests/minute limit. If one customer does 10 lookups, no other customer can use it for a minute.

**Fix:** Use IP-based or session-based rate limiting for public endpoints.

### 3. IMPROVEMENT: Rela order on booking.create sets delivery date to appointment date, not 1 day before
In `booking.create` (line 809), when `hasStorage` is true, the Rela delivery date is set to the appointment date itself. But the scheduler (`relaScheduler.ts`) sets it to 1 day before. This inconsistency means tires ordered via booking.create might arrive on the day of the appointment instead of the day before.

**Fix:** Set delivery date to 1 day before the appointment date in booking.create as well.

### 4. IMPROVEMENT: No relaPlate reset when user switches from "Ja" to "Nein" and back
When user selects "Ja", enters a plate, then switches to "Nein" (which resets relaSearchTriggered), then back to "Ja", the old plate is still there but relaSearchTriggered is false. The user would need to click search again. This is actually OK behavior, but the search results are gone.

### 5. BUG: Booking.create doesn't validate that the selected slot is within business hours
The create mutation checks for blocked slots, lunch break, and capacity, but doesn't verify that the time slot actually falls within the configured business hours for that day. A crafted request could book at any time.

**Fix:** Add business hours validation in booking.create.

### 6. IMPROVEMENT: Stat cards in AdminRelaOrders.tsx only show current page stats
The four stat cards (bestellt, geliefert, fehler, auto) are computed from the currently loaded page of orders, not the full dataset. This is misleading when there are multiple pages.

**Fix:** Return aggregate stats from the backend alongside paginated results.

### 7. MINOR: handleReset doesn't reset relaPlate and relaSearchTriggered
When user clicks "Neue Buchung" on step 5, the reset function doesn't clear Rela-related state.

**Fix:** Add relaPlate, relaSearchTriggered, storageChecked, dismissedUpselling to handleReset.

### 8. MINOR: ICS calendar file doesn't include VTIMEZONE component
The ICS file uses TZID=Europe/Zurich but doesn't include the VTIMEZONE definition. Some calendar apps may not handle this correctly.

## Priority Fixes
1. #1 (date not reset on storage change) - User-facing bug
2. #3 (delivery date inconsistency) - Business logic bug
3. #5 (business hours validation) - Security issue
4. #7 (handleReset incomplete) - User-facing bug
5. #2 (global rate limit) - Scalability issue
6. #6 (stat cards) - UX improvement
