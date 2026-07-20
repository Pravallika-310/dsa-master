# Supabase Setup

Your app now uses Supabase for authentication and for storing every user's
progress. Two steps to activate it:

## 1. Run the SQL schema

1. Create a project at https://supabase.com (or use an existing one).
2. Open **SQL Editor → New query** in the Supabase dashboard.
3. Paste the contents of `supabase/schema.sql` and run it.

This creates three tables — `problem_progress`, `user_activity`,
`user_settings` — all with Row Level Security enabled, so a user can only
ever read or write their own rows (enforced by Postgres, not just the
client-side code).

## 2. Add your project credentials

Open `supabase-client.js` and replace the two placeholders:

```js
const SUPABASE_URL = 'YOUR_SUPABASE_PROJECT_URL';   // Project Settings → API → Project URL
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';  // Project Settings → API → anon/public key
```

The anon key is safe to ship in client-side code — access control comes from
the Row Level Security policies in the schema, not from hiding this key.

## 3. Email confirmation (optional)

By default, Supabase requires email confirmation before a new account can
log in. For local testing you can turn this off:
**Authentication → Providers → Email → "Confirm email" toggle**.
If you leave it on, users will see a "check your email" message after
registering, matching what the register form already handles.

## What changed in the app

- `index.html` — added a login/register screen and a small user chip +
  logout button in the sidebar. Everything else (layout, nav, views) is
  untouched.
- `auth.js` — new file. Handles register/login/logout and shows the app
  only once a Supabase session exists.
- `script.js` — the old `localStorage`-based `loadState()`/`saveState()`
  functions are gone. `state` is now loaded from Supabase on login
  (`loadFullStateFromDB`) and every user action (toggle solved/favorite/
  revision, save a note, change theme, import, reset) writes straight to
  Supabase in the background. All rendering and UI logic is unchanged.
- `style.css` — added styles for the new auth screen and user chip only.
- `supabase-client.js` — new file, initializes the Supabase client.
- `supabase/schema.sql` — new file, the database schema described above.

## Data model note

Your UI currently tracks three per-problem states — **Solved**, **★
Favorite** (your "Bookmarked"), and **↻ Revision** — plus free-text notes.
These are the three flags stored per problem in `problem_progress` and
they're what get auto-saved on every toggle. There's no separate "In
Progress" status in the current UI (no toggle for it anywhere), so nothing
maps to it yet. If you want a dedicated "In Progress" state as a fourth,
mutually-exclusive-or-not status, that's a small addition (one more boolean
column + one more button on the problem card) — let me know and I'll add it
without disturbing anything else.
