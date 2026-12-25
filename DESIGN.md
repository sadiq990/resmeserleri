# Tablo: design and plan

Approved 2026-12-25. Personal use only, runs on the owner's computer.

## Intent
Collect Pinterest pictures on one page, get great old paintings daily without
pasting anything, and see any of them as a painted canvas at a real size, on
its own or on a living-room wall.

## Approaches considered
- Static HTML only: rejected, the browser cannot reliably read Pinterest or museum images across origins.
- **Small Node server + plain HTML/JS (picked):** no build step, no account, no paid service.
- Paid AI repainting: rejected, costs money; the paint look is computed in the browser instead.

## Behaviour
- Paste a pin, public board or public profile link. Boards and profiles are re-read hourly while the page is used.
  Pinterest's public feed returns about the 50 newest pins only.
- Clicking a picture enlarges it; a button opens it on Pinterest (or at the museum).
- "Old masters": 12 paintings a day, made before 1910, from the Art Institute of Chicago's highlighted public-domain works.
- Ten topics the owner listed (cinematic landscape, European village, ...): new photos every day, mixed from
  Wikimedia Commons' curated categories, WordPress Photos (CC0) and, when `.env` holds `UNSPLASH_ACCESS_KEY`, Unsplash.
  Links open the same search on Pinterest and Unsplash. Openverse was dropped: 10 anonymous searches a day.
- Unsplash rules followed: its own image addresses, author credit, a report when a photo is used.
- Canvas: oil-paint effect, width/height 10-300 x 10-200 cm, edges: picture wraps, white, black, wood frame.
- Wall: the same canvas in a 3D living room, true to scale, draggable, wall colour selectable.

## Non-goals
Accounts, selling, Pinterest-wide search.

## Constraints
Binds to 127.0.0.1. Image proxy only fetches i.pinimg.com, www.artic.edu, pd.w.org and Wikimedia's image hosts, no redirects.
Museum requests carry a generic client name, never personal details.

## Look
A painted gallery wall: deep green, brass accent, one typeface (Archivo, wide cut for headings, covers Azerbaijani).
The page opens on the owner's own picture, framed, whose lamp comes on once. A click opens it like any other.
The studio starts every picture with no added paint. A clicked picture grows into its own room, painted in
the wall colour that suits it. Phones get one picture per row, swipe between pictures and a bottom sheet in the studio.

## Tasks
1. `lib/sources.mjs` + `server.mjs`: link parsing, feeds, storage, image proxy (`test/server.test.mjs`).
2. `public/index.html`, `app.js`, `i18n.js`, `style.css`: wall, add link, enlarged view.
3. `public/paint.js` (pure, `test/paint.test.mjs`) + `paint-worker.js`: oil-paint effect.
4. `public/geometry.js` (pure, `test/paint.test.mjs`) + `scene.js`: canvas, edges, living room.
5. Browser check at desktop and phone width.

## Review focus
- Private, deleted or video pin: clear message, nothing saved.
- Same link pasted twice: no duplicate.
- Pinterest or museum offline: saved wall still opens.
- A removed board picture must not return on refresh.
- Size far from the picture's proportions: crop, never stretch.

## Designer's picks, frames and picture light

- `lib/picks.json` holds 205 hand-picked landscape pictures, each at least 1920 px wide, in four groups: `main` (100 pictures in seven styles without battles: digital medieval and fantasy art linked from Wallhaven, classical paintings from Wikimedia Commons; opens first) with originals at least 3840 px wide, `war` (battle paintings, originals at least 3840 px wide), `home` (Amalfi and Lake Como, from Unsplash) and `empire` (classic paintings mixed with well-liked Unsplash photos). It stores links only. Unsplash images load straight from Unsplash, the others through `/img`.
- Each pick carries advice: canvas width, frame, wall colour and a short note in both languages. The studio opens with that advice applied.
- The viewer links to the original file for print (`public/print.js`) and states the widest sharp print at 150 dpi.
- Automatic topics keep landscape pictures only (ratio 1.15 to 2.4). Pasted Pinterest links keep any shape.
- Gold and silver frames are a moulding profile swept around the canvas (`public/moulding.js`).
- The picture light hangs above every canvas. The button or a press on the lamp switches it. Switching it on dims the daylight.
- In the room two slim wall chandeliers with candle lights and crystal drops hang beside the picture. They follow its size and place, share its switch, and can be taken away.
- The wall has procedural plaster relief, corner shading, skirting and ceiling moulding.
- `share.cmd` (`--share`) opens the site to the local network for viewing. Only this computer can add or remove pictures.

## Hosted version (Vercel)

- `npm run build` writes `dist/`: the page, its fonts, the used parts of three.js and `state.json`. No key, no personal wall.
- `api/img.mjs` resizes pictures and only accepts addresses that are part of the site.
- `SITE_PASSWORD` (Vercel environment variable) puts the whole site behind a sign-in page
  (`lib/login.mjs`). A visitor is remembered for 90 days; a new password signs everyone out. Without it the build leaves out the
  Wallhaven art, because its artists did not permit republishing.
- Topics are a snapshot. `npm run snapshot` copies the current ones from the local wall; build and publish again after it.
