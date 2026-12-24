# Prisma Business Centre

| Page | What it is |
|---|---|
| `/` | Home: the building, every space in it, what is on record and what is a drawing, interiors, location, visit form |
| `/walk` | **Explore building.** The whole building in 3D: pick a level, it opens, step into any place, walk, ride the escalators, take the lift. Day and night |
| `/tour` | The floor tour as films: a floor opens, then you step into its rooms. Works on machines without 3D |
| `/sheet?unit=804` | One-page unit sheet to print or save as PDF |
| `/manage` | Sales dashboard: enquiries, carpet areas, prices, sold units, contact details, visitor interest |

## Run it on this computer
- `npm run dev` opens it at http://localhost:5190
- `npm run build` makes the finished site in `dist/`, `npm run preview` shows that at http://localhost:5191
- The dashboard password for this computer is in the file `.dev.vars` (made by itself, never published). Enquiries made here are kept in `data/site.db`.

## Publish on Cloudflare Pages
1. `npx wrangler login`, then `npx wrangler d1 create prisma`. Paste the id it prints into `wrangler.toml`.
2. Create the Pages project: build command `npm run build`, output folder `dist`.
3. In the project's settings add `ADMIN_PASSWORD` as a secret (long, not the one in `.dev.vars`) and `SITE_URL` as the full address of the site. `LEAD_WEBHOOK` is optional: every new enquiry is also sent to that `https://` address.
4. Publish, open `/manage`, sign in, and send yourself one test visit request.

`npm run cloudflare` runs the built site on Cloudflare's own software on this computer first.

## Three kinds of information
Nothing on the site is made up and passed off as fact. `docs/SOURCES.md` has the full record.

- **On record:** what the project's papers say (name, address, RERA number, survey numbers, 74 units with 50 sold and 24 left).
- **Architect's concept:** the shape of the building, measured off the architect's film.
- **Example fit-out:** ours, to show what a space could become. The Royal Enfield showroom is one of these, not a tenant.

Carpet areas, prices and availability are not known, so the site says "Contact developer for details" until you fill them in at `/manage`.

## Change text, prices, floors, units
- Carpet areas, prices, sold units, phone and fit-out rates: in the dashboard.
- Building facts: `src/config/site.js`. The list of every space: `src/config/units.js`. Tour words: `src/config/tour.js`.
- Places in the 3D building, their stops and texts: `src/scene/explore/data.js` (levels G to 3 and the roof) and `offices.js` (floors 4 to 8).

**Confirm with the developer before publishing:** number of floors, unit layouts and numbers, RERA number, today's sold and remaining units, phone number, the spelling (their picture and hoarding say "Business Center", this site says "Business Centre"), and the wording of `/privacy`. The shop names in the architect's film are left out on purpose: add a name only when that shop has signed. Before the site goes public, get a written yes from the developer, and from Royal Enfield (or its dealer) for the use of the name.

## When the approved drawings arrive
1. Levels and lines: `blender/spec.py`. Everything in the 3D building is drawn from it.
2. Office suites: `src/scene/lib/layout.js`, in metres.
3. The list of spaces and their carpet areas: `src/config/units.js`, or the dashboard.
4. Build the model again (below), then the films and pictures.

## Links that open at a view
- `/walk?level=o7` opens a level: `roof`, `o8` to `o4`, `l3`, `l2`, `l1`, `g`, `park`.
- `/walk?place=804` steps into a unit, by its number (`G-03`, `1-05`, `3-01`, `804`) or a place's name (`garden`, `terrace`, `parking`, `lobby`, `lifts-8`, `open-6`, `wing-4`).
- Add `&spot=cabin` (the names of the stops), `&theme=warm` (`minimal`, `warm`, `dark`), `&time=20` (6 to 22).
- `/walk?place=showroom&spot=gear` (main, display, reception, lounge, gear, consult, delivery).
- `/tour?floor=6&room=cabin` opens a room, `/tour?open=5` opens floor 5.

## The 3D building
Our own model, drawn in code by the scripts in `blender/`; nothing bought or downloaded. Its light is worked out in Blender once and saved as pictures ("light maps"), so the page only shows it and stays quick.

| File | What it makes |
|---|---|
| `spec.py` | Levels, lines, bays: the building in numbers |
| `arch.py`, `tower.py`, `tower_props.py`, `cars.py` | Walls, glass, stairs, levels; tables, plants, cars |
| `hall.py`, `props.py`, `bikes.py`, `parts.py`, `engines.py` | The Royal Enfield showroom and its motorcycles |
| `mats.py`, `tower_tex.py`, `hall_tex.py`, `liveries.py`, `art.py` | Colours, stone, timber, brick, prints, tank paint |
| `bake_tower.py`, `finish.py` | Light maps and the files in `public/models`, plus `src/scene/building/data.json` |

After a change, in Git Bash from the project folder (about half an hour with an RTX 2050; add `quick` for a one-minute trial):
```
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
"$B" -b --factory-startup --python blender/bake_tower.py -- things
"$B" -b --factory-startup --python blender/bake_tower.py -- tower
"$B" -b --factory-startup --python blender/bake_tower.py -- hall
"$B" -b --factory-startup --python blender/bake_tower.py -- probe
py blender/finish.py light probe plan tower && npm run build
```
On the page: `src/scene/explore` (levels, camera, places, office floors), `src/scene/showroom` (the hall and its motorcycles), `src/scene/procedural` (office interiors, neighbourhood). `docs/BUILD_NOTES.md` explains how the parts fit together.

## The Royal Enfield showroom
Ten motorcycles, seven models, in ground-floor unit G-01. Names, short lines and published figures: `src/scene/showroom/info.js`. Phones get lighter models and half-size light maps. Browsers without 3D get pictures.

## Floor tour (`/tour`)
The floors above lift away, the camera rises over the open floor, then you step into its rooms. Floors 4 to 8 each have their own film. All of it is recorded from the same 3D building.

**Swapping in your own pictures and videos:** put finished 16:9 files in `film-work/incoming`, named `aerial`, `tower`, `plan`, `lounge`, `cabin`, `meeting` (pictures) or `intro`, `a`, `b` (videos), then run (on a Mac write `python3` instead of `py`; it needs `opencv-python`, `numpy` and `pillow`, and ffmpeg):
```
py tools/lock.py --check
npm run build
```
It lines the stills up with the videos, moves the hover shapes along, makes the backwards versions and encodes 3840 (CRF 12) and 1920 sizes. Look at `film-work/check/` to see the shapes over a ruler. Files you do not supply keep using our own 3D. If you supply video `a`, it plays for every floor.

4K videos ship in 20 MB parts because Cloudflare Pages refuses files over 25 MB. `film-work/` is not part of the site.

**Zoom:** visitors can zoom the tour from about 45% to 600%. Sharper pieces (`*_hd0-3.jpg`) load when zooming in and wider views (`*_wide_*.jpg`) when zooming out. These are filmed from our own 3D with `node tools/film.mjs zoom film-work/zoom 3840`. A still you replace with an AI picture has no wider view, so that picture zooms in only.

To re-film our own 3D after a design change: `node tools/film_stage.mjs` in one window, then in a second one, in Git Bash, `bash tools/film_all.sh`. It films every picture and floor and encodes them, in about 10 minutes on the PC this was made on. Then `npm run build`. For a single piece, see the top of `tools/film.mjs` and `tools/lock.py`.

## Tests
`npm test` and `npm run lint` check the server and the code. `node tools/test_site.mjs <outDir>` runs booking, dashboard and accessibility on a throwaway database (stop `npm run preview` first, only one can run). With `npm run preview` running, `bash tools/test_all.sh <outDir>` runs every page test; `tools/test_explore.mjs` is the one for the 3D building, `tools/test_smooth.mjs` measures how smoothly everything moves.

## The demo on Vercel
https://prisma-business-centre-demo.vercel.app (project `prisma-business-centre-demo`, search engines kept out).
To update it: `npm run build`, `npm run vercel`, then `vercel deploy --prod` inside `vercel-site/`, then `node tools/vercel_check.mjs https://prisma-business-centre-demo.vercel.app`.
The free plan takes 100 MB, so films are 1080p and the 4K pictures WebP there. Bookings and the owner's dashboard need `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `ADMIN_PASSWORD` in the project's environment variables, and a new deploy.
