# Mental game (SB Blueprint Phase 1, user 2026-11-08; migrations 20261109000000 + 20261109000100)
- Standard tools on her Mental GP page (`mental-game.tsx`, forms `mental-game-client.tsx`, actions `mental-actions.ts`,
  data `mental-data.ts`, content `src/lib/mental.ts`, no imports, unit-tested): intensity checks 1-10 vs her zone
  (`mental_intensity_checks`; her zone is `zone_low`/`zone_high` on `mental_game_plans`, set in the Intensity check
  section, `saveZone`), monthly self-scan of ten skills 1-5 (`mental_scans.scores`, order = `SCAN_SKILLS`,
  append only), guided breathing/imagery sessions (`/mental/session/[slug]`, `session-client.tsx`) and the practice
  journal (`/mental/journal?week=`: `journal_entries` per day, `journal_weeks` look-back; practice days marked).
- Guided sessions are training drills (`drills.guide` = slug, seeded) in the new `mental` training category: as a
  routine they show in TWIS with "Start →", "Log it" ticks today's check (streaks, achievements, "Locked In"), and
  `private.offseason_tally` leaves mental routines out of Leaderboard session points. TWIS items can carry a `link`
  (practice days: "Journal →").
- Lessons (user, 2026-11-12; migration 20261112023653): eight Standard lessons at the top of her Mental GP (`#lessons`;
  user, 2026-12-15: "move the lessons to the top of the page": `MentalLessons` above her plan, which has its own
  "Mental Game Plan" heading (`#plan`), then the tools; a mentor's view of her still shows the plan first),
  content in `src/lib/mental-lessons.ts` (no imports, unit-tested; slugs are stored, never rename, append only), page
  `/mental/lessons/[slug]` (the idea, steps to build her own version, by position or situation, a rep for practice,
  "Lock it in", links to her Mental GP tools, prev/next; parts in `components/lesson-parts.tsx`).
  - They apply the skills to game moments and don't re-teach G3 Advanced (user, 2026-11-12, after an overlap review):
    the teaching stays in Mental Toughness, Hitting Approach and the habit chapters. `deeper` = G3 chapter slugs, shown
    as "Go deeper in G3 Advanced" only to players with G3. A unit test keeps lesson titles off the G3 titles.
  - Her answer to the lesson's question finishes it (`player_mental_lessons`: first `completed_at`; `saveMentalLesson`).
    Lessons with a `planField` (1 pre-pitch routine, 2 big-moment plan, 4 reset routine, 8 pre-game routine) save the
    answer into her Mental Game Plan (`mental_game_plans`) instead of the lesson row, so there's one copy; the lesson
    pre-fills from the plan. Only she sees the form; coaches and her parents read the answer. Mentors don't read lesson
    answers, but they do read her plan, so they see the four plan-field answers there.
  - "Up next": `nextLesson()` picks the first open lesson that builds her weakest skills on the latest self-scan
    (`skills` = `SCAN_SKILLS` keys; her top scores and a flat scan don't count), else the next in order.
- Coach training, "Coaching the Mental Game" (user, 2026-11-12): a separate course for coaches, never shown to players,
  in Dugout → Training → Coach training (`/dugout/training/coach`, `/dugout/training/coach/[slug]`, all staff). Nine
  modules in `src/lib/coach-training.ts`: why it matters, what to do, "say this / not this", one thing to try this
  week, a takeaway, the player lessons it goes with (`pairsWith`; every player lesson has one), and the coach's notes.
  The last module covers wellbeing and when to get help (988, parents, licensed professionals). Progress and notes in
  `coach_mental_lessons` (exception to staff RLS: each staff member keeps their own, viewers included; admins read
  everyone's and see a staff progress list). The course page also shows the team's progress on the player lessons.
- Mentors read her zone, intensity checks and self-scans, not the journal or her lesson answers (except what's in her plan).
- Lessons changed 2026-12-15 (user): Lesson 3 (`nerves`) leads with "Nervousness = Excitement + Worry" (`keyLine`, set
  large before the idea) and "This is what it feels like to be excited"; Lesson 5 (slug `slumps`, stored, unchanged) is
  now "Time Traveling Not Allowed" (move on from the past, prepare for the next one); Lesson 9 (`confidence-sources`,
  "Where Does Confidence Come From?") compares outer and inner sources (`compare`), gives the 15 to 18 minutes a day
  action, and has a T-chart (`tChart`, `TChart` in `components/lesson-parts.tsx`): Poison (words she uses when she's
  frustrated) and Superpower (what she'd tell a struggling best friend). Both sides are required to finish it and save
  to her plan (`mental_game_plans.poison_words` / `superpower_words`, 500 characters each, migration
  20261215153923), shown as a T-chart under her plan (`PlanTChart` in `mental.tsx`); the lesson's own answer is her
  one area. The coach module "Your Words Become Her Self-Talk" pairs with it.
- Her Mental GP page (user, 2026-12-15): the lessons, then her plan (with her team's Team Reset Words and "Print my
  Mental Game Plan Card"), then Five wins after practice (`#wins`), then the tools.
- Mental Game Plan Card (user, 2026-12-15): `/players/[playerId]/mental/card/pdf` (`card/pdf/route.ts`,
  `src/lib/pdf/mental-card-pdf.tsx`), a 4 × 6 in card, front and back, on white paper: her name, number, team and
  position; focus words; the Team Reset Words (Dugout → Culture); her four routines; on the back the T-chart, her
  confidence statements and Lesson 9's line. Blank parts print as lines to write on; long answers are cut to fit.
  Whoever can open her Mental GP can print it (`checkPlayerPage` in `src/lib/auth.ts`).
- Five wins after practice (user, 2026-12-15; migration 20261215153926): after each team practice (a `team_events`
  row of kind practice; it ends at its end time, else two hours after it starts, America/New_York), every player's
  own login gets a `five-wins` notification for three hours (`notifications.expires_at`; the bell and /notifications
  leave expired ones out), from `private.send_five_wins()` every ten minutes (pg_cron). She lists five things she did
  well on `/mental/five-wins` (`practice_wins`, five lines up to 200 characters; `saveFiveWins`), up to a day after
  the practice; logging clears the alert. Her Five Wins score (`src/lib/five-wins.ts`) is the share of her last ten
  practices she logged, from `five_wins(player)` (her current teams' practices from 2026-12-15 on); it counts only
  this. She writes; coaches and her parents read; mentors don't. Off with the Mental GP (Switchboard `player.mental`).
  Phones don't buzz: there's no push (no service worker), so the bell shows when she opens the app.
- My signals archived (user, 2026-11-23: "archive the green yellow red section … remove references in any training";
  migration 20261123113941): the green / yellow / red signs and releases are no longer shown or edited anywhere. Their
  columns on `mental_game_plans` (`green_signs`, `yellow_signs`, `red_signs`, `yellow_release`, `red_release`) keep what
  players wrote, so it can come back; the app doesn't load them. The lessons, guided sessions, coach course and the G3
  Mental Toughness course no longer talk in those colors: the G3 steps "Green, Yellow, Red" became "Catch It Early"
  (rewritten in place: saved places are step numbers), and the Red-Light Breath session is now Long Exhale (its slug
  `red-light-breath` stays, it's stored). Unit tests fail if the colors come back into that training.
- G3 Advanced: the Mental Toughness chapter is written (no longer "coming"): a `course` of step-through lessons with
  quick checks (`CourseStep` in advanced-book.ts, `course-client.tsx`; place saved in
  `player_advanced_chapters.course_step/course_done_at`), then the foundation habits; "Mark chapter complete" waits
  for the course. Only append course steps at the end (saved places are step numbers).
- DB tests: `tests/db/mental.test.sql`, `tests/db/mental_lessons.test.sql`; unit: `tests/unit/mental-lessons.test.ts`.
