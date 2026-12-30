# Filmelo CMS: how to work on it

Read this first. It is how this project has been built so far, and how Hassan likes to work.

## Who it's for

Hassan runs the work. He is not a programmer by temperament: he thinks visually. So:
- Talk to him in plain, friendly words. No jargon, no code in chat unless he asks.
- Short replies. Say what changed and what he should try, not how you did it.
- He asks for big things in one message. Do them all, test them, publish, then report briefly.
- He likes it bold, playful and lively (Persona 5 / Instagram energy), but it must stay clear and easy.
  Every new thing should have exactly one home; don't reach the same thing from many menus.
- Never use a vignette effect in any image or design.

## What it is

- `frontend/`: React 18 + Vite, react-router 6, `motion/react`, `@dnd-kit`. Deploys to Vercel on every push to `main`
  (https://filmelo-cms-1.vercel.app).
- `backend/`: Express + PostgreSQL + JWT. Deploys to Render on every push to `main` (https://filmelo-cms.onrender.com).
  `GET /health` shows the live commit. Keep `build: 'v5-studio'` as it is.
- The database upgrades itself when the server starts: add a line to the list in `backend/db/schema.js`
  (`CREATE TABLE IF NOT EXISTS` / `ALTER TABLE … IF NOT EXISTS`). Never write a step that loses data.
- `mobile/`: the Android app wrapper. `design/icons/list.json`: the icon list. After changing it, run
  `node ../design/icons/build.mjs` from `frontend/`.
- Restore points are branches (tags can't be pushed): `design/classic-2026-12-19`, `design/before-one-place`.

## Where things live (one place per thing)

`frontend/src/lib/worlds.js` lists every place and its tabs. Admin: Home, Brands, Tasks, Shoots, Posts, Files, Team
(People, Map, Logins, Activity), Messages, Money, Reports, Settings (You, Character, Music, Opening film, Archive, Export…).
Client: Home, Work done, Files, Reports, Messages, Projects, Invoices, Settings.

Two looks: "Feed" (Instagram style) and "Classic", switched on the top bar (`lib/look.js`). Clients always get Classic.
Light and dark themes. Everything must work on a 360px phone with no sideways scrolling.

How screens read (keep to this): one direction, top to bottom; one thing at a time; the next step written as a plain
sentence; every switch that is on looks filled and obvious (`frontend/src/glance.css`). Calm layout, showy finish:
the moving video wall on Home (`components/Wall.jsx`, never shows hidden clients), brand-coloured cards, short entrances.

Recent pieces:
- Months (`backend/lib/months.js`): unfinished lines on old monthly Trello cards that nobody was given are `leftover`.
  They don't count as work anywhere and only show inside their own old card. Progress uses this month's card only.
- Posted: in the database it is `status='done'` plus `posted_at`, so pay
  and progress never change with it; the API takes and gives `status: 'posted'` / `posted: true` (`stageOf` in `lib/tasks.js`).
  It turns on by itself when ORION sees the video on Instagram, or by hand.
- The board (`pages/TrelloPage.jsx`, `routes/board.js`): every editor sees every brand that isn't hidden, and takes free videos
  (`POST /tasks/:id/take`, first one wins, one person per video; `/drop` puts it back). Tasks never lists work without a person.
  Editors: Board and My tasks (By brand, List, By stage, Week) are separate places. Other brand pages stay limited to their own.
- Projects hold videos and static posts (`tasks.kind`). The New button makes a task, a project or a brand (`components/NewTask.jsx`).
  A project made here joins Trello's card of the same name instead of doubling (`lib/orionsync.js`).
- Posts can have the team's own name (`posts.alias`), shown everywhere instead of the caption. A linked video's name wins.
- Finished video (`tasks.drive_link`, `components/DriveVideo.jsx`): pasted on the task, plays on the task and its card. Once completed
  it is a file by itself (`deliverables.task_id`, `lib/portal.js`): the file reads name and link from the task, never a second copy.
- What a client sees (`routes/portal.js`, `components/Portal.jsx`, tables `project_viewers`, `task_viewers`): an admin picks the login,
  the project and each video. Nothing shows by itself. The link reaches a client only when the video is completed.
- Video and post are linked once (`PUT /tasks/:id/post`, `tasks.post_id` + `tasks.posted_on`, `components/PostLink.jsx`), from the task,
  the calendar or Posted, and all three show it. Only a day known: ORION's post joins later when that day has exactly one.
- Footage stages: To do, Shot, Uploaded, Underway, Review, Completed, Posted. Shot and Uploaded are `status='todo'` plus `shot_at` /
  `uploaded_at` (`lib/stages.js`, `footage` in the API), so pay, progress and Trello never change with them. Static posts skip them (`colsFor`).
- Shoots (`routes/shoots.js`, `pages/ShootsPage.jsx`, `components/ShootSheet.jsx`, table `shoots`, `tasks.shoot_id`): a calendar of shooting days.
  A shoot belongs to a brand; its videos are the same tasks as on the brand's board, never copies. People on it can tick Shot and Uploaded.
- Mentions in tasks (`components/Mention.jsx`, `task_comments.mentions`): the person gets a notification, and may read and answer that task even
  when it isn't theirs, never change it or see its pay (`seen` in `routes/tasks.js`).
- Designs already on Instagram (`components/PostedStatics.jsx`, `/posts/statics`): in Static posts an admin taps the ones Filmelo made. Each becomes a
  posted static post on the project of its month (made if missing), without a person or pay (`tasks.from_post`). Tapping again takes it off.
- Ads (`components/Ads.jsx`, Money > Ads, and a tile on the brand page): read by ORION, admins only. Numbers from an older month say which month.
  Every month is kept in `ad_months`: ORION sends the finished months from Ads Manager, and the running one is written down as it goes.
- Renaming (`components/Rename.jsx`): a pencil next to brand, card and project names; big name fields in sheets show one too. A name changed here
  survives Trello syncs, and a renamed monthly card still counts for its month through `orion_title` (`monthFor`).
- Times are picked from tappable slots (`components/TimePick.jsx`). Don't use `<input type="time">`: it fails on iPhones.
- Posts: ticking live means posted; the rest of the checklist is extras. Each day shows posted/total.
- Owed (`routes/pay.js`, table `payouts`): approved work less what was marked as paid. It only keeps the record.
- Work done (`pages/WorkDone.jsx`, `routes/work.js`, `lib/drivefiles.js`): everything made for a client,
  with the files kept on Google Drive and opened on the page. An admin loads a prepared list or a Drive folder
  link, then switches it on for the client's login. New work stays hidden until an admin shows it.
- Music (`routes/music.js`, `lib/music.js`, `pages/admin/MusicPage.jsx`): songs an admin uploads, played for
  everyone, with a master volume (the loudest it can ever be) and each person's own slider under it.
- Characters (`lib/hero.js`, `pages/CharacterPage.jsx`): everyone designs their own. A finished task shows
  it cheering (`lib/celebrate.js`); the last task of a project plays a battle it wins (`lib/battle.js`).
- Activity (`routes/trail.js`, `lib/track.js`, `pages/admin/TrailPage.jsx`): when each person came in, the
  pages they opened and the buttons they pressed. Never what they type. Kept 180 days. Admins only.
- Opening film (`components/OpeningFilm.jsx`, `routes/films.js`, `pages/admin/FilmsPage.jsx`, films in
  `frontend/public/intro/`): each person sees their role's film the first time they open Filmelo, then the
  tutorial starts by itself. Two switches per person (`users.film_next`, `users.tour_next`) turn themselves off
  once played; admins switch them back on for one person (their Activity page) or a whole role (Settings →
  Opening film). Clients get "Filmelo promo", admins and the team get "Come on in"; admins can upload others.
- Tutorial (`lib/tour.js`, `components/Tour.jsx`): one per role, with practice data so nothing real changes.
  When you add a new place, add a step for it.

## Rules that matter

- This repository is public. Never put in it: passwords, keys, tokens, the app signing key, or the names of
  hidden clients and hidden people. Names and links belong in the database, set from the admin screens.
  Before each commit: `git diff --cached | grep -ciE "BEGIN .*PRIVATE|password ="` should be 0, and look
  for any client name you were told is private.
- Hidden ("private") people and clients are seen only by the super admin. Every new list or route must
  respect that (see `backend/lib/access.js`: `visible`, `person`, `canSeeClient`).
- A client only ever sees their own things.
- Never type, ask for, or show passwords in chat. Hassan sets his own.
- Pushing to `main` is approved for this project. Publishing, posting, sending, paying or deleting anything
  outside it (Meta, Drive sharing, emails) needs his clear yes first.
- Use only music, images and characters Filmelo has the right to use; draw original ones rather than copy.

## Testing before publishing

Test locally first, every time. The kit is in `tools/testkit/` (see its README): a local Postgres, the server,
made-up data, and browser checks for every role on phone and computer, both looks, both themes, plus
accessibility and contrast. Run the checks that touch what you changed, and `e2e2.py` + `sec.py` before
any push. Look at screenshots yourself before saying something looks right.

Publish:
```
git add -A
git commit -m "Plain sentence of what changed"
git push origin HEAD:main HEAD:design/boards-and-app
```
Then confirm the live site: Vercel status at
`https://api.github.com/repos/thehassanehsan/filmelo-cms/commits/main/status`, and `/health` on Render
shows the new commit (about 3 minutes if backend files changed).
