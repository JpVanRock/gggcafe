-- =============================================================================
-- GGG.Cafe — Team Reset Words and the Lesson 9 T-chart (user, 2026-12-15)
--
-- Team Reset Words: three words the head coach sets on Coaches Dugout → Culture, which the team uses to reset when
-- something isn't going its way. They go on every player's Mental Game Plan Card (her Mental GP, as a PDF). Like the
-- rest of team_culture: staff read, the head coach writes, players and their parents read their own team's.
--
-- The T-chart from Mental GP Lesson 9 ("Where Does Confidence Come From?"): her poison words (what she says when
-- she's frustrated, the ones to avoid) and her superpower words (what she'd say to a best friend who's struggling).
-- They live in her Mental Game Plan, so they show there, print on her card, and follow the plan's access rules.
-- =============================================================================

alter table public.team_culture
  add column reset_words text[] not null default '{}'
    check (cardinality(reset_words) <= 3 and char_length(array_to_string(reset_words, '')) <= 72);
comment on column public.team_culture.reset_words is
  'Team Reset Words (Dugout → Culture, user 2026-12-15): up to three, each up to 24 characters (checked by the app); printed on every player''s Mental Game Plan Card.';

alter table public.mental_game_plans
  add column poison_words     text check (char_length(poison_words) <= 500),
  add column superpower_words text check (char_length(superpower_words) <= 500);
comment on column public.mental_game_plans.poison_words is 'Lesson 9''s T-chart: the words she uses when she''s frustrated (the ones to avoid).';
comment on column public.mental_game_plans.superpower_words is 'Lesson 9''s T-chart: what she''d say to encourage a best friend who''s struggling.';
