// The five account types (user, 2026-11-08): how each one signs up, its home
// page, and what it can use, side by side. Drawn by the admin-only FAQ at
// /faq/accounts; the sign-up form uses SIGNUP_TYPES. Keep it in step with the
// site (src/lib/roles.ts, the 20261108210100_account_types migration) whenever
// a feature or its access changes. No imports, so it runs in unit tests.

export const SIGNUP_TYPES = ["head-coach", "assistant-coach", "player", "parent", "mentor"] as const;
export type SignupType = (typeof SIGNUP_TYPES)[number];

export const SIGNUP_LABEL: Record<SignupType, string> = {
  "head-coach": "Head Coach",
  "assistant-coach": "Assistant Coach",
  player: "Player",
  parent: "Parent",
  mentor: "Mentor",
};

/**
 * A mentor's phone number from the sign-up form (user, 2026-12-10: admins need a way to reach mentors), as typed but
 * trimmed, or null when it isn't a phone number: digits with spaces, dashes, dots, brackets or a leading +, 10 to 15
 * digits, at most 30 characters.
 */
export function cleanPhone(raw: unknown): string | null {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!s || s.length > 30 || !/^\+?[\d\s().-]+$/.test(s)) return null;
  const digits = s.replace(/\D/g, "").length;
  return digits >= 10 && digits <= 15 ? s : null;
}

export type AccountType = {
  key: SignupType;
  label: string;
  /** how the account is created and who approves it */
  signup: string;
  /** where it lands after signing in */
  home: string;
};

export const ACCOUNT_TYPES: AccountType[] = [
  {
    key: "head-coach",
    label: "Head Coach",
    signup: "Signs up with an email and confirms it; an admin approves. Registers the team and builds the official roster. A coach who is also a parent claims their daughter from the dashboard and switches between Coach and Parent pages with one login.",
    home: "Coaches dashboard: approvals, check-ins, every Dugout tab",
  },
  {
    key: "assistant-coach",
    label: "Assistant Coach",
    signup: "Signs up with an email and confirms it, then enters the team's parent code from the head coach; a head coach (or an admin) approves.",
    home: "Assistant dashboard: this week, practice plans, their Dugout tabs",
  },
  {
    key: "player",
    label: "Player",
    signup: "Doesn't sign up: her parent creates her username login on the family page, with no email and nothing to confirm. Players never get the code. Under 13: her parent's verified consent comes first. (Players who signed up with an email before 2026-11-16 keep their accounts.)",
    home: "Her player menu",
  },
  {
    key: "parent",
    label: "Parent",
    signup: "Signs up with an email and confirms it, then enters the parent code and the daughter's name, and is in at once when the name matches a player on the current roster (the head coach is notified). A name that matches no one waits for the head coach.",
    home: "Family page",
  },
  {
    key: "mentor",
    label: "Mentor",
    signup: "Mentors and skill coaches sign up with their phone number (only site admins see it; they can change it on their mentor page) and confirm their email, then enter the team's parent code and ask for one player (her parents approve) or the whole team (the head coach approves).",
    home: "Mentor page: the team's roster or her approved players",
  },
];

/**
 * yes  = a softball (full use)
 * part = a softball tagged PART (some of it; `condition` says which part)
 * own  = a softball tagged OWN (only her own, or their own players/plans)
 * view = a softball tagged VIEW (read only)
 * no   = an empty outline
 */
export type Level = "yes" | "part" | "own" | "view" | "no";
export const LEVELS: Level[] = ["yes", "part", "own", "view", "no"];

export type Row = { name: string; detail: string; access: Record<SignupType, Level>; condition?: string };

const row = (
  name: string,
  detail: string,
  [head, assistant, player, parent, mentor]: [Level, Level, Level, Level, Level],
  condition?: string,
): Row => ({
  name,
  detail,
  access: { "head-coach": head, "assistant-coach": assistant, player, parent, mentor },
  ...(condition ? { condition } : {}),
});

export const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Home page",
    rows: [
      row("Coaches dashboard", "Approvals waiting, Leadership check-ins, team and player counts, the Coaches Dugout.", ["yes", "part", "no", "no", "no"],
        "Assistants get their own view: this week's calendar, practice plans for the next two weeks, their drafts, and player claims to approve."),
      row("Player menu", "The cafe-menu dashboard: TWIS, Goals, Pop Report, Mental GP, Softball IQ, Trophy Room.", ["yes", "yes", "own", "view", "part"],
        "Coaches open every player's menu. Parents view their daughter's, read only (View as on the family page). Mentors read Goals, the Pop Report and Mental GP of the players they're approved for."),
      row("Family page", "Their daughter's team: coming up on the calendar (and the month calendar), team standards, culture and season goals, her goals and team commitment, team budget totals (no names), her login, the Yearbook with G3 Advanced, and coaches' sign-ups to pick a time for her.", ["part", "part", "no", "yes", "no"],
        "A coach who is also a parent here claims their daughter from the dashboard (a head coach's claim is approved at once, an assistant's waits for the head coach) and gets this page too, with the Coach / Parent switch at the top."),
      row("Five wins after practice", "After each practice the bell asks her for five things she did well (for three hours); her Five Wins score is the share of her last ten practices she logged.", ["view", "view", "own", "view", "no"],
        "Only she logs them, up to a day after the practice; coaches and her parents read them, mentors don't. Off with the Mental GP (Switchboard)."),
      row("Mental Game Plan Card", "A printable 4 × 6 card (PDF, from Mental GP): her plan, the team's Team Reset Words and her Poison / Superpower T-chart.", ["yes", "yes", "own", "view", "no"]),
      row("Team Reset Words", "Three words the team uses to reset when something isn't going its way (Coaches Dugout → Culture); they print on every player's Mental Game Plan Card.", ["yes", "view", "view", "view", "no"],
        "The head coach sets them; players and parents see them on her Mental GP."),
      row("My Journal", "Her notes and voice memos from mentor sessions (a pill in Mental GP).", ["no", "no", "own", "view", "part"],
        "Hers: her parents read it; a mentor reads only the entries she shares with them; coaches don't see it (the user's choice)."),
      row("Video calls", "Zoom calls with one player or a group from one team, held on GGG.Cafe and never recorded, with a chat beside the video that's saved with the call.", ["yes", "view", "part", "part", "part"],
        "Off until a site admin turns them on for a team; then the head coach switches them on for mentors (the Switchboard). Head coaches and her mentors book them; she and her parents are told and join; head coaches can drop in and can invite her mentors, who see it on their calendar and join; assistants see them on the Calendar."),
      row("Mentor page", "Mentor Roster: the team's roster or her approved players, each with links to Goals, the Pop Report and Mental GP; a calendar of her training and her video calls (the ones she booked and the ones a head coach invited her to), plus the practices and games of the teams she checks; Messages (an inbox of live chats; whole-team mentors can also write once to everyone on the team): a conversation with each player (a photo or a drill too, shared with coaches if she chooses; the player answers) and one with each player's parents (summaries; they answer and get them by email), training for one player or a group, video calls with one player or a group from one team (where the head coach allows), notes and focus areas with the coaches.", ["no", "no", "no", "no", "yes"]),
    ],
  },
  {
    title: "Coaches Dugout",
    rows: [
      row("Roster", "The season's roster, editing a player's name, profile and jersey number, player accounts, approvals, moving a player to another team, the coaching staff, and staff duties & standards (the duty matrix, the staff commitment, the before-practice checklist).", ["yes", "part", "no", "no", "no"],
        "Assistants edit players and approve player claims, and see the staff duties; parent requests, coach sign-ups and the duty matrix go to head coaches."),
      row("Culture", "Team Standards and Team Culture.", ["yes", "no", "view", "no", "no"], "Players read them in From the Dugout."),
      row("Calendar", "Practices and events, one time or repeating, that show on every player's TWIS; offseason dates; parent sign-ups (a block of time split into slots of 5 to 60 minutes, with your own title, that parents pick a time in, first come, first served; copy the link or email it to them from the site).", ["yes", "yes", "view", "part", "no"],
        "Players see the dates in TWIS. A parent the head coach makes team admin changes the team's calendar (not the offseason dates or sign-ups). Parents of the team's current players see sign-ups on their family page and calendar and pick a time for their own daughter."),
      row("Practice Plans", "Build, finalize, print and share practice plans; notes and a cue for each player; the install checklist.", ["yes", "part", "part", "no", "no"],
        "Assistants view and print every plan but change only the plans they write (the head coach's are view only); they work the install checklist. Players see a plan's notes and their own cue in TWIS."),
      row("Training", "The season roadmap, team routines, athletic testing, the team's measurement list, bullpens, BP rounds graded swing by swing, the Team Hitting Philosophy, the Throwing Program for position players (Outies, Innies, Catchers), the offseason draft, and Coach training: Coaching the Mental Game, nine short modules for coaches with their own notes and the team's progress on the players' Mental GP lessons.", ["yes", "part", "view", "no", "no"],
        "Assistants plan phases, push routines, run testing and take Coach training, and read the hitting philosophy and throwing program; the head coach writes those two and runs the draft. Players see their phase, routines and results, the hitting philosophy and their group's throwing program on their Team page, never Coach training. Each coach's training notes are their own; admins see who finished which modules."),
      row("GameDay", "Player cards, lineups with DP/FLEX and game-day jobs, defensive rotations, the lineup and umpire cards, substitutions with the re-entry rule, the depth chart, and box scores with quality at-bat grades.", ["yes", "no", "no", "part", "no"],
        "A parent the head coach makes team admin works the team's GameDay too (everything but sharing a lineup with the staff)."),
      row("Playbook", "The team call sheet and organization playbook, team quizzes, and the scouting checklist on opponents.", ["yes", "yes", "part", "no", "no"],
        "Players see only the calls on their team's sheet (as flashcards) and published team quizzes; scouting stays with the staff."),
      row("Drill Library", "Every drill, tagged, with video links.", ["yes", "yes", "no", "no", "part"], "Mentors pick drills to suggest and can add new ones."),
      row("Budget", "Fees, payments, income and expenses (one at a time, or many at once from an Excel or CSV file), tournament credits, and out-of-pocket spending by coaches or parents and its repayment.", ["yes", "view", "no", "view", "no"],
        "Assistants see the whole budget but can't change it. Parents see team totals only, with no names."),
      row("Parents", "The parent code, parent requests that didn't match the roster, approved parents, and which of them is a team admin.", ["yes", "no", "no", "no", "no"],
        "Assistants and view-only staff can read the parent code; only head coaches change it. Players never see it."),
      row("Mentors", "Approve mentors for the whole team, read their notes and focus areas and reply, read the messages they share.", ["yes", "no", "no", "part", "no"],
        "Parents approve a mentor for their daughter and read every message, note and focus area about her, and write to her mentors in their own conversation, which she doesn't see (family page). Admins read every message, and see what happened to each (Message center), and see each mentor's email and phone on the Mentors tab."),
    ],
  },
  {
    title: "Teams and players",
    rows: [
      row("Teams and seasons", "Register a team, seasons, games, opponents, the welcome message.", ["yes", "yes", "no", "no", "no"]),
      row("Players and intake", "Players page and Player intake: the official roster.", ["yes", "yes", "no", "no", "no"]),
      row("Coach-only notes", "Pop Report coach notes and Movement Preferences editing.", ["yes", "yes", "no", "no", "no"]),
      row("Leadership Guide picks", "Pick a player to train as a leader (Full Leadership Program or Leadership Light for 11 and under), sign off her plan, award the certificate.", ["yes", "yes", "own", "no", "no"],
        "The player works through her own guide when she has G3 Advanced and a coach picked her."),
      row("Offseason Leaderboard", "Team standings, Player of the Week, + Activity.", ["yes", "yes", "yes", "no", "no"]),
      row("Team Yearbook", "Season photos tagged by player (G3 Advanced).", ["yes", "yes", "view", "part", "no"],
        "Parents of a G3 Advanced player add photos; G3 Advanced players view them."),
      row("Notifications", "The bell: a new Player of the Week; for players, the five-wins alert after each practice.", ["yes", "no", "own", "no", "no"],
        "A player's five-wins alert shows for three hours after a practice on the team calendar ends, and clears when she logs it."),
      row("Team measurements", "One measurement for the whole roster at once; each value shows on that player's Pop Report.", ["yes", "yes", "no", "part", "no"],
        "A parent the head coach makes team admin enters them for the team's current roster (names and numbers only; nothing else about the players)."),
      row("Switchboard", "Turn parts of the site on or off for a team, for Players, Parents and Mentors (the pill under the main menu).", ["yes", "no", "no", "no", "no"],
        "Head coaches and admins. Off hides it on the site and stops new posts; nothing saved is lost. Coaches always see everything."),
    ],
  },
  {
    title: "Accounts and approvals",
    rows: [
      row("Approve head coaches", "New head coach sign-ups.", ["no", "no", "no", "no", "no"], "Admins only."),
      row("Approve assistant coaches", "Assistant sign-ups for the head coach's team.", ["yes", "no", "no", "no", "no"]),
      row("Approve player claims", "Match a player's claim to her roster spot.", ["yes", "yes", "no", "no", "no"]),
      row("Approve parents", "Match a parent to the daughter on the roster.", ["yes", "no", "no", "no", "no"],
        "Only when it doesn't happen on its own: a parent with the parent code and her name as it is on the current roster is in at once, and head coaches and admins get a notification."),
      row("Make a parent team admin", "Let an approved parent change the team's calendar, GameDay and measurements.", ["yes", "no", "no", "no", "no"],
        "Coaches Dugout → Parents. The role ends if the parent's access is removed."),
      row("Create a player's login", "A username and password for a daughter without an email.", ["no", "no", "no", "own", "no"],
        "An approved parent, for a daughter on the team's current roster. If her birth date isn't on her profile, the parent adds it first. Under 13: only after the parent accepts the consent notice. No email and no confirmation: she signs in right away."),
      row("Give parental consent", "Accept the consent notice before a player under 13 can sign in (COPPA).", ["no", "no", "no", "own", "no"],
        "Parents accept it and can withdraw it on the family page. It's on file at once, with their name, sign-in email, the time, IP address and browser as the record; no admin check. Coaches never see consent records. Signed forms sent before 2026-11-16 that are still waiting are checked by an admin on the Roster tab."),
      row("Reset that login's password", "A new password for a player login a parent created.", ["yes", "no", "no", "own", "no"]),
      row("Medical & emergency card", "Emergency contacts, allergies, conditions and medications; a game-day view.", ["yes", "no", "no", "own", "no"],
        "Head coaches and her approved parents only (not assistants, teammates or the player)."),
      row("Preseason questionnaire", "Sizes (jersey, pants, socks), top three jersey numbers, positions she wants, goals.", ["view", "view", "no", "own", "no"],
        "Parents fill it in on the family page. Coaches see the team's answers on the Roster tab."),
      row("Welcome packet", "The coach's letter, team policies and how-to-help tips on the family page.", ["yes", "no", "no", "view", "no"],
        "Head coaches write it (Parents tab); approved parents read it and mark each item read."),
      row("Change roles, remove staff", "Head Coach, Assistant Coach or Viewer, on the Roster tab.", ["no", "no", "no", "no", "no"], "Admins only."),
      row("View as a parent or mentor", "See their family page or mentor home as they see it, read only, to help with their questions: Preview as parent and Preview as mentor links on the Dugout's Parents and Mentors tabs. Under it, what they can't see themselves: their email in full (and a mentor's phone), when the account was made and confirmed, and their last sign-in. A team with no mentors yet shows an example mentor's page with the team's roster and schedule.", ["no", "no", "no", "no", "no"],
        "Admins only: Coaches Dugout → Parents or Mentors, or the View as page."),
    ],
  },
];

export const QUESTIONS: { q: string; a: string[] }[] = [
  {
    q: "Why does every sign-up confirm an email first?",
    a: [
      "So only real people with a working inbox get in. The link in the email finishes the sign-up; until it's opened, the account can't sign in.",
      "Signing up doesn't open anything. After confirming, each account joins its team with the parent code on its own page, then waits for a person to approve it: an admin for head coaches (no code), a head coach for assistant coaches, and a player's parents (one player) or the head coach (the whole team) for mentors.",
      "Parents don't wait: they're in as soon as the daughter's name they typed matches one player on the team's current roster, and head coaches and admins are notified. A name that matches no one waits for the head coach.",
    ],
  },
  {
    q: "What is the parent code, and who gets it?",
    a: [
      "Each team has one six-character code to join, the parent code (the old team code is retired). Parents, assistant coaches and mentors sign up, confirm their email, then enter it on their own page; head coaches don't need one (an admin approves them).",
      "Never give it to players: anyone with it can join as a parent of a girl on the roster. Players don't sign up at all: a parent creates each player's login. Players can't see the code.",
      "Coaches see it in Coaches Dugout → Parents and Roster. A head coach turns it on, makes a new one (the old one stops working) or turns it off; everyone already approved keeps access. If someone joined as a parent who shouldn't have, remove them and make a new code.",
      "Signed-out visitors can't see the list of teams.",
    ],
  },
  {
    q: "A player has no email. How does she get in?",
    a: [
      "Her parent signs up as a Parent and joins with the parent code. Once approved (at once when her name matches the roster), the family page's \"Create Player Login\" button opens Logins & Teams, where the parent picks her username and password. There's no email and nothing to confirm: she signs in with them right away.",
      "Then the family page has a See her view link: it shows her pages as she sees them, read only, and Family menu on her pages brings the parent back.",
      "It works only for a daughter on the official roster the head coach built for the current season, and only once per player. If her birth date isn't on her profile, the parent adds it there first. She signs in with the username instead of an email; her parent or a head coach can reset the password.",
      "Her login opens only her player pages. Player accounts can't open the family pages or join a team as a parent, so she never needs her parent's login.",
      "If she's under 13, the parent first reads the consent notice on Logins & Teams and clicks Accept; then the login form appears right away. We keep their name, sign-in email, the time, IP address and browser as the record. A coach can't approve an under-13 player's own profile claim without that consent.",
    ],
  },
  {
    q: "What can't an assistant coach do?",
    a: [
      "Assistants don't get Culture, GameDay, Parents or Mentors in the Coaches Dugout, and they don't approve parents or other coaches.",
      "They see every practice plan and can print it, but change only the plans they write. The head coach's plans are view only for them.",
    ],
  },
  {
    q: "Where does the admin fit?",
    a: [
      "The admin isn't a sign-up type. It has everything a head coach has, plus approving head coaches, approving any mentor request, reading every mentor message, checking parents' consent for players under 13, changing roles, these FAQ pages and Site health (errors, the job worker, connected services). Head coaches and admins both unlock G3 Advanced for a player (Coaches Dugout → Roster).",
    ],
  },
  {
    q: "A coach is also a parent on the team. Do they need two logins?",
    a: [
      "No. Coach sign-ups can tick \"I'm also a parent\" and name their daughter. Once approved, the coach claims her from the dashboard (\"Also a parent on the team?\"): a head coach's claim is approved at once, an assistant's waits for the head coach like any parent's.",
      "Then a Coach / Parent switch sits at the top of every page: Coach opens the dashboard, Parent opens the family page with the parents' menu.",
    ],
  },
  {
    q: "What can a team admin parent do?",
    a: [
      "A head coach makes an approved parent the team admin on Coaches Dugout → Parents. That parent gets a Coaches Dugout with three tabs for that team: Calendar, GameDay (lineups, player cards, depth chart, box scores) and Measurements (each value lands on the player's Pop Report).",
      "Nothing else opens: they see teammates only by name, number and position, never coach notes, medical cards, the budget details or other teams. Taking the role away, or removing the parent, ends it.",
    ],
  },
  {
    q: "What does the Switchboard turn off?",
    a: [
      "Head coaches (and admins) open it from the Switchboard pill under the main menu. The card at the top names the team being changed; admins pick any registered team from its dropdown. For one team, it turns off features for Players (Goals, Pop Report, Mental GP, My Journal, Training, Softball IQ, Trophy Room, Leaderboard, + Activity, Team page, Yearbook), Parents (Team Budget, welcome packet, questionnaire, View as player, Yearbook, Calendar, Team Standards & Culture, Her goals) and Mentors (messages, training, notes, what they can see, and video calls once a site admin turns calls on for the team).",
      "Off hides it on the site and stops new posts; nothing saved is deleted, and switching it back on brings it all back. Some things stay on for safety or the law: TWIS, the medical card, her login and consent, and parents' oversight of mentors. A player on two teams loses a feature if either team turns it off.",
    ],
  },
  {
    q: "How do parent sign-ups work?",
    a: [
      "Coaches, assistants and admins add one on Coaches Dugout → Calendar → Parent sign-ups: a title, a day, a start and an end, and how long each slot is (5 to 60 minutes). The site splits it into slots, puts it on the team calendar, and opens its page, where you copy the link or email it to the parents of the team's current players (one email each; nobody sees the addresses).",
      "Parents see it at the top of their family page (\"Pick a time\"), on their calendar and through the link. Each family takes one time per player, first come, first served: a taken time is gone for everyone else, and the page updates as others pick. They can switch to another open time or give theirs back until the day. Once they have a time they can leave the coaches a note (only coaches and that player's parents see it), answering the question the coach can add. Coaches see who took each time, with any note, and can free one. The day and times can't change once it's saved; remove it and add a new one instead.",
    ],
  },
  {
    q: "How do video calls work, and who can use them?",
    a: [
      "They're off for every team until a site admin turns them on for that team on the Switchboard. Then the team's head coach decides whether mentors can book them too (Mentors → Video calls, off at first). With a team's calls off, nobody on it can book, start or join one; a player on two teams needs both to allow it.",
      "Head coaches book calls on Coaches Dugout → Calendar, mentors on their dashboard or the player's page, with one player or a group from one team, up to the whole roster (every player's parents are invited; a family sees only its own daughter named). Every invited player and her approved parents are told (the bell) and join from the call page, which opens 10 minutes early; head coaches can drop in. A head coach can also invite mentors who work with every player on the call (a whole-team mentor, or her one-on-one mentor): the call goes on their mentor calendar and their Video Calls board, they're told and emailed, and they join from the same page, as long as they still work with those players. Everyone waits in Zoom's waiting room until the host lets them in, and nothing is recorded.",
      "When booking, \"Show on calendars\" picks where the call is listed: her week on her player page, her parents' calendar and (for a mentor's call) the Coaches Dugout calendar, all ticked to start. The person who booked it always has it on their own calendar, and so does every mentor a head coach invited. Her parents are told about every call either way.",
    ],
  },
  {
    q: "How do I change someone's role or remove them?",
    a: [
      "Coaches Dugout → Roster → Coaching staff. Admins can switch anyone between Head Coach, Assistant Coach and Viewer, or remove them from the staff.",
      "Someone removed keeps their account; their dashboard says \"No coach access\" instead of asking them to wait for approval.",
    ],
  },
  {
    q: "What does everyone agree to?",
    a: [
      "The Terms of Service and the Privacy & Security Notice: with a checkbox at sign-up, or on a one-time page the next time they open GGG.Cafe (accounts made before the Terms, and player logins a parent created). A parent or guardian agrees for a player under 18. Players under 13 can't sign themselves up: a parent gives verified consent, then makes their login.",
      "Each agreement is saved with its date and version. When the Terms change in a way that matters, everyone is asked again.",
    ],
  },
  {
    q: "Can people put GGG.Cafe on their phone like an app?",
    a: [
      "Yes, with nothing to download from an app store. iPhone: open the site in Safari, tap Share, then Add to Home Screen. Android: open it in Chrome and tap Install app (or Add to Home screen in the ⋮ menu).",
      "It opens full screen with the GGG.Cafe icon and goes straight to each person's own home page. Everyone signs in once inside the app (an iPhone keeps home-screen apps signed in separately from Safari). Updates arrive on their own, and nothing is saved on the phone for offline use.",
    ],
  },
];
