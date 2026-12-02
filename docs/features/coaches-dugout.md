# Coaches Dugout (`/dugout`, nav "Coaches Dugout")
- Header tabs (`dugout/tabs.tsx`): Roster (`/dugout/roster`, first: user 2026-11-08), Culture (`/dugout`; Team Standards + Team Culture), Calendar (`/dugout/calendar`),
  Practice Plans (`/dugout/plans`), Training, GameDay (`/dugout/gameday`), Playbook (`/dugout/playbook`), Drill Library (`/dugout/drills`),
  Budget (`/dugout/budget`; the tab says just "Budget" so the row fits, user 2026-11-12), Parents (`/dugout/parents`).
  The header is the title and the team logo with no description (the tabs say what's here; design audit 2026-11-18, N1).
  The team logo is 64px on phones (user, 2026-11-18, N1b) and 152px from tablets up, here and on every page that shows it.
- The coach dashboard (`/dashboard`, `dashboard/page.tsx` + `dashboard/needs.ts`; design audit 2026-11-18, P1) opens with
  "Needs you" (`NeedsYou`): approvals by the tab they're decided on (player claims, coach sign-ups and parental consents →
  Roster; parents asking to join → Parents; mentors → Mentors), players who still owe fees (→ Budget), the next game in
  the next two weeks with no lineup or a draft one (→ GameDay), and lineups left in draft. The Dugout tiles come in three
  groups (Team, Game day, Development) and Roster, Parents and Mentors carry how many wait there. "Get started" shows a
  head coach only until the team, its roster and the parent code are in place.
- GameDay (tab renamed from "GameDay Prep"; from the user's Lineup + Defensive Rotations tabs): "+ New lineup" is a primary
  button over the list (`ActionDisclosure`, open when there are none; design audit 2026-11-18, N4; Practice Plans' "+ New
  practice plan" and the Drill Library's "+ Add a drill" work the same way since the audit's second round), and a lineup's date shows
  its year when it isn't this year. Season player cards
  (`gameday_profiles`: hitting type power/contact/gap, base running pure/intelligent/average, typed
  AVG/OBP/K% used only until box scores exist, `batting_season` wins) and game lineups
  (`gameday_lineups`: batting order uuid[], `defense` {rotation: {player: P..RF|Sub}}, `pitching`
  {rotation: primary/secondary/chase[]}, 1-7 rotations). The pitcher of a rotation is whoever plays P.
  Builder `gameday/[lineupId]/builder.tsx` (autosave, drag order, rotation checks); Finalize & Print
  (`/dugout/gameday/[id]/pdf`, `src/lib/pdf/lineup-pdf.tsx`, landscape lineup card) / Finalize & Share
  (`shareLineup`, same email/mailto flow; `ShareButton` takes the action and return path). Helpers in
  `src/lib/gameday.ts` (no imports; unit-tested). Team pills (`?team=`) appear when there is more than one own team.
- Team Budget layout (user, 2026-11-12): left column = Registration costs (collapsible like the other sections; its
  summary shows the per-player total, and it opens until costs are set), "Add an expense", "Discount or extra charge
  for a player" and "Outstanding Reimbursements" (repaying out-of-pocket items); right column = money coming in
  ("Record a player payment", "Add fundraisers or other income"), then "Tournament credit won or used" and "Out of
  Pocket Expenses". The income total is labeled "Fundraisers or other income".
- Team Budget, per team and season (`?season=`): registration costs every player owes (`budget_fees`,
  saved by `save_budget_fees`), per-player discount/extra charge (`budget_adjustments`), and the ledger
  `budget_entries` (kind payment/income/expense). Money math in `src/lib/budget.ts` (cents; no
  imports; unit-tested). Head coaches/admins edit (user 2026-11-08: assistants view only; migration 20261109100000),
  other staff view. Income sources include Fundraiser, Sponsor, Donation and Reimbursement (money back to the team).
  Player payments have a category (user, 2026-11-12; migration 20261112001052): Registration, Equipment or Other
  (`PAYMENT_CATEGORIES`; older payments without one count as Registration, `paymentCategory`). Only Registration
  counts toward the registration fees a player owes (`playerBalances`; the player table shows equipment and other
  payments in their own column); the summary's "collected" is registration payments, and equipment/other player
  payments count as other income. "Record a player payment" has the category and a full-width note; each
  payment in the ledger has Edit (category, how it was paid, note; `updatePayment`) as well as Remove.
  User, 2026-11-11 (migration 20261111234239):
  - Tournament credits: credit the team wins toward future entry fees and credit it uses, entered with their own
    form ("Tournament credit won or used"). User, 2026-11-12: kept apart from the team ledger and balance, in their
    own table (`budget_credits`, kind won/used; migration 20261112001755 moved any credit lines out of the ledger).
    The Tournament credits card keeps their running balance across seasons (`creditLedger`); using more than the
    balance is refused. The staff page notes the credit balance under the summary. Migration 20261112003427 moved
    the credit lines the old form saved during that deploy (dropping one exact duplicate) and the team ledger now
    refuses tournament-credit lines (`budget_entries_no_tournament_credit_check`). `team_budget_summary()` returns
    the team's credits (all seasons) as `credits`, which parents see in their own Tournament credits section with
    its running balance (`CreditsSummary`, below the budget on the family page and in the coaches' Parent view).
  - Coaches' out-of-pocket ledger (`budget_coach_expenses`, same access as the budget): what a coach (or a
    volunteer) paid with their own money, kept apart from the team balance (only a repayment from team money is a
    team expense, because that money leaves the team), with spent / repaid / still owed, who is
    owed what, and a running "owed" column (`coachLedger`, `coachTotals`). "Repay a coach" marks checked items
    repaid (`reimburse_coach_expenses`, one transaction) and, by default, records one "Out-of-pocket reimbursement"
    expense for their total in the team ledger; removing that expense (or Undo) makes the items owed again
    (trigger `unmark_coach_reimbursement`).
  - User, 2026-11-12 (migration 20261112004649): out-of-pocket expenses can be a coach's or a parent's (`paid_by_role`,
    chosen in "Out of Pocket Expenses"; this team's approved parents are suggested); the repayment expense is
    "Out-of-pocket reimbursement" (was "Coach reimbursement"), with no names because parents see expenses.
  - The general expense/income form leaves out "Out-of-pocket reimbursement" (`ENTRY_FORM_CATEGORIES`): repayments come
    from the coaches' ledger. Parents' totals (`team_budget_summary`) include reimbursements as ordinary income and
    expenses; tournament credits and the coaches' ledger aren't shown to parents.
  - Import from a spreadsheet (user, 2026-11-13; head coaches/admins, full width under the forms): upload an Excel
    (.xlsx) or CSV file of player payments, expenses and income for the season shown. "Download the template"
    (`budget/template/route.ts`) gives a workbook with the columns (Date, Type, Category, Amount, Player, Method,
    Description), dropdowns with this season's roster, and a How to sheet. Coaches' own sheets work when a row in the
    first 15 names a date and an amount (or money in / money out) column; Type can be left out when a player, a money
    in/out column, the category or a negative amount says it. Uploading shows every line first (nothing is saved),
    the rows that need fixing by row number, and lines already in the budget (same kind, date, amount, player,
    category and description), which are left out so the same file twice adds nothing twice; Import saves the rest in
    one insert. Categories the budget doesn't have, and everyday words ("hotel", "raffle"), map to its categories or
    Other (the original word kept as the description). Tournament credit, discounts and out-of-pocket items aren't
    imported (their own forms). Rules in `src/lib/budget-import.ts` (no imports; unit-tested), the actions in
    `budget/import-actions.ts` (every line checked again on import: `validLine`), the panel `budget/import-panel.tsx`.
    Excel files are read and written by `src/lib/spreadsheet.ts` (no dependencies; zip and XML with node:zlib, with
    size limits against zip bombs). Up to 500 lines and 1 MB per file; .xls and Numbers files get a "save as .xlsx" message.
  - Last updated (user, 2026-11-12): `budget_changes` keeps, per team and season, when anything in the budget last
    changed (registration costs, discounts, ledger lines added, changed or removed), written only by the trigger
    `note_budget_change` (staff read it; nobody sets it). `team_budget_summary()` returns it as `updated_at`, and
    `BudgetSummary` shows "Last updated" at its top, so parents (and the coaches' Parent view) see it.
- Parents (user's choice: sign-in accounts, team totals only): parents sign up at `/register` (name,
  email, password), confirm the email, and on `/family` enter the parent code and their daughter's name. The Parents
  and Roster tabs show the team's parent code (`team_parent_codes`, user 2026-11-16: the team's one join code, for
  parents, assistant coaches and mentors, never players; see account-types.md). A parent with the parent code whose daughter's name matches a player on the
  current roster is approved at once and the head coaches are notified; the head coach approves the rest by matching
  each to a player (`parent_links`, status pending/approved/declined). Parents are not staff and can read no
  app tables; they get data only through security-definer functions: `parent_home()` (their links)
  and `team_budget_summary()` (staff, or approved parents of that team), which returns team totals,
  expenses/income and player payments as daily totals with no names. `components/budget-summary.tsx`
  draws it for parents and as the coaches' summary/"Preview as parent", with "Details" pop-ups listing each
  expense / income line item by category. Non-staff parents signing in are sent from /dashboard to
  /family (players to /me).
- Calendar: month grid Monday–Sunday (`?month=2026-11`; day-by-day list on phones) of `team_events`
  plus games (read-only; games are managed on the team page). These are the same events TWIS shows,
  so anything entered here appears in each player's TWIS. Only coaches/admins add, change or remove
  them (RLS on team_events; the UI is read-only for viewers). "+ Event" sits just left of the month
  arrows (user, 2026-11-11; + on a day starts the same form on that day). An event is one time or
  repeats (`components/repeat-fields.tsx`, rules in `src/lib/recurrence.ts`, unit-tested): every day,
  every week or every 2 weeks on chosen days, or every month (a month without that day is skipped),
  through an "Ends on" date; at most `MAX_OCCURRENCES` (150) dates per save, and a live line says what
  will be added. Each date is its own row sharing `series_id`. Changing one can cover "This and later
  ones in the series" (they keep their own dates); removing can too. `updated_by` is set by trigger and
  shown as "Changed by". Event form parsing (`readEventForm`, `readRepeat`) is shared with the team
  page's "Add to schedule" form in `src/lib/team-events.ts`.
- Team Standards (ordered list, title + optional detail) and Team Culture (optional headline +
  description, blank line = new paragraph) per team; saved together by the `save_team_dugout` RPC.
  Players see them in the "From the Dugout" strip above TWIS (`components/dugout-strip.tsx`): Team
  Standards / Team Culture pill buttons open pop-ups, one section per active own team.
  Saving never drops a saved standard (user's report, 2026-11-11: adding one from an old page wiped the others).
  `save_team_dugout` (migration 20261111054114) keeps each standard by id: the form sends each row's id, its new ones,
  and the ids the coach removed (`standard_removed`); only those are deleted. A row without an id but with a saved
  title is that standard (no duplicates from an older form); saved standards the form didn't mention stay, after its
  list. As a second guard the form carries the version it loaded (`standards-version.ts`: a hash of the standards,
  headline and statement) and the save refuses an out-of-date form with "reload". The form is keyed by the version, so
  after a save it starts over from what's saved. No history is kept of earlier lists.
- Coach's Responsibilities (user, 2026-11-11, from the user's own sheet): the first pill on the strip at the bottom of
  the Coaches Dugout (`coachResponsibilities` prop), coaches only. Sixteen responsibilities and "Teaching Creates
  Understanding" in `src/lib/coach-responsibilities.ts` (`key: true` = the ones the user set in bold), then
  Coaching Etiquette ("Creating a Habit of Excellence", four points; the sheet's "11 Strong" title left out, user's call).
- Drill library: `practice_drills` (shared by all teams), tags `drill_tag` (labels in `src/lib/dugout.ts`,
  user's list: infield, outfield, defense, catchers, pitchers, catchers & pitchers, warm-up routine,
  throwing routine), optional usual equipment and video link (`video_url`, https) copied into plans;
  "Watch the drill" shows in the library, builder, final plan and PDF.
- Practice plans: setup (date, start time, indoor/outdoor, total time, location, focus), then the
  builder (`plans/[planId]/builder.tsx` with its parts `builder-library`, `builder-timeline`, `builder-field`, `builder-shared`; @dnd-kit): drag library drills into the timeline (or + Add),
  reorder, each drill needs a time limit (required to finalize), coaches (staff coaches/admins or a
  typed name) and optional equipment; custom blocks (water break) have no drill_id. Drills are
  copied into the plan (`practice_plan_drills`) so printed plans don't change with the library.
  Field: drag players from the team's active roster (latest season) to positions, or tap a player
  then a position; several players can share a position and one player can be in several spots.
  Autosaves through the `save_practice_plan` RPC (one transaction; final plans raise P0004).
- Finalize & Print: finalizes, opens `/dugout/plans/[id]/pdf` (@react-pdf/renderer, `src/lib/pdf/`,
  DM Sans + Jost WOFF files and the logo PNG traced in via next.config.ts). Finalize & Share: pick
  coaches (`coaching_staff()` RPC: coach/admin emails, coaches only), emails the PDF through Resend;
  without RESEND_API_KEY/EMAIL_FROM it opens the coach's email app (mailto) instead.
  Final plans are read-only (`sheet.tsx`) until "Reopen to edit".
- Practice-plan math (clock times, totals, equipment checklist, finalize checks) lives in
  `src/lib/dugout.ts` (no imports; unit-tested). Field layout `FIELD_SPOT` is shared by web and PDF.
- Team admins (user, 2026-11-12): a parent the head coach names gets only Calendar, GameDay and Measurements
  (`/dugout/measurements`, the team measurement grid, also linked from Training → Measurements). See account-types.md.

## Parent sign-ups (user, 2026-12-02)
"Add a feature where a coach can choose a time-block on their calendar that appears on parents' dashboards", in time
increments the coach picks, with their own title; parents take one first come, first served, and a taken one is gone for
the others; the coach copies the link or emails it to parents through the site.
- **Coaches** (head coaches, assistants, admins; viewers read): Calendar → Parent sign-ups (`dugout/calendar/page.tsx`,
  `signup-forms.tsx`, `signup-actions.ts`). "+ New sign-up": title (80), day (today or later), start, end, slot length
  (`SLOT_MINUTES`: 5, 10, 15, 20, 30, 45, 60), where (120) and notes (1000), with a live line saying what it makes
  ("8 slots of 15 minutes, 6:00–8:00 PM"). At least 1 slot and at most `MAX_SLOTS` (96); a last part shorter than a slot
  is left off. Saving opens the sign-up's page `/dugout/calendar/signups/[sheetId]`: the link (`requestOrigin()` +
  `/family/signups/[id]`) with Copy link, Email parents, every time with the player whose family took it ("Free it"),
  and changing the title, place or notes, or removing it. The day and times can't change once saved (a trigger): remove
  it and add another. The list on the calendar shows the last 30 days and ahead; the month grid shows each one
  ("Sign-up · title", "3 of 8 times taken").
- **Email parents**: `email_signup_sheet()` queues job `email.signup_sheet` (docs/architecture/jobs.md) for the parents of
  the team's current players (approved links, active on the current season's roster) and returns how many; a second
  click within 10 minutes is the same job. The worker reads the addresses with `jobs_signup_sheet_email()` and sends one
  email each (`signupSheetEmail` in `src/lib/jobs/rules.ts`), so no coach sees them. Without Resend set up the button
  says to copy the link instead.
- **Parents**: the family page lists them (`Sign-ups` card), puts "Pick a time" in Needs you for each daughter without a
  time on an open one, and her booked time in Coming up; the family calendar shows each one ("Your time: 6:15 PM").
  The page `/family/signups/[sheetId]` (the emailed link; a signed-out parent signs in and lands back on it: `?next=` in
  `src/proxy.ts` and the sign-in action, `safeNext()` keeps it to this site's paths) shows every time as a button, one
  card per daughter on that team's current roster: open (tap to take it), hers (with Give it back), a sister's (named),
  or Taken. Taking another open time moves her there. Times others take update live (`<Live table="signup_slots">`,
  Supabase Realtime, plus the 30-second check).
- **Database** (migration 20261202203800, `tests/db/signups.test.sql`): `signup_sheets` and `signup_slots` (made by a
  trigger when the sheet is saved), staff RLS plus parents reading their daughters' current teams'. Parents write only
  through `book_signup_slot(slot, player)` (her approved parent, on the team's current roster, before the day; P0013 a
  past day, P0014 someone else took it; a unique index keeps one slot per player per sheet, so two parents of the same
  daughter can't take two) and `release_signup_slot(slot)` (her parent before the day, or any coach). The slot math is
  `src/lib/signups.ts` (no imports, `tests/unit/signups.test.ts`); loading and calendar entries `src/lib/signup-data.ts`.
  Other families' names never show to parents (Taken).
- **Notes** (user, 2026-12-02: "a section for a parent to add a note once signed up"; migration 20261202222607): once her
  family has a time, her parent can leave the coaches a note (500 characters) under the times, and change or clear it
  until the day; it stays with her if she switches times. The coach can put a question above the box ("Question for
  parents", `note_prompt`, 200 characters) when adding the sign-up or later. Coaches see each note under that family's
  time on the sign-up page. `signup_notes` (one per player per sign-up) is kept apart from the slots because every
  parent on the team reads the slots: staff and her own approved parents read a note; parents write only through
  `save_signup_note()` (P0015 before she has a time, P0013 after the day; empty removes it).

## Video calls (user, 2026-11-12)
Calendar → Video calls (coaches only, not team admins): every call on the team from the last 30 days and ahead;
head coaches book one with a player, and can cancel any. Off until a site admin turns calls on for the team.
docs/features/video-calls.md.
