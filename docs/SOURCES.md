# Where every fact and shape comes from

Three kinds of information live on this site and are never mixed. Each one has its own label in the page.

| Kind | Meaning | Label on the page |
|---|---|---|
| A. Project record | Supplied by the owner of this site from project and statutory papers | "Project record" |
| B. Architect's concept | Read off the developer's film and pictures. A drawing of an idea, not as built | "Architect's concept" |
| C. Proposed experience | Made for this site: fit-outs, camera tours, demonstrations | "Example fit-out" |

## A. Project record (supplied 22 December 2026, not yet checked against the RERA portal)

- Prisma Business Centre, Sai Pari Developers, 474/1 AB Road, Rau, Indore, Madhya Pradesh
- MP RERA P-IND-22-3744
- Survey numbers 150/1/1, 150/1/3, 150/1/4, village Rau, tehsil and district Indore
- 74 units registered: 50 sold, 24 remaining (RERA index)
- Offices confirmed up to at least floor 3
- Formats: retail, restaurants, cafes, hospitality and terrace-top spaces
- Marketing listings mention underground parking for about 300 cars. Marketing figure, not surveyed

**Not known, never shown as fact:** land area, FSI, carpet areas, unit sizes, floor heights, structural sizes, prices, which units are free.
The page says "Contact developer for details" for each of these.

## B. Architect's concept

Film by Genesis Design Studio, 2 min 12 s, two uploads of the same film:
https://youtu.be/yWEhoV09jIQ (1080p, used) and https://youtu.be/qyG4UxdVMIc (360p).
The film opens with its own disclaimer: a visualisation of the architect's concept, not a detailed or final presentation.
Two still pictures from the developer: `reference/6_official_elevation.webp`, `reference/7_official_long_side.webp`.

Shapes were measured, not guessed: 60 corners marked in 13 frames, cameras and corners solved together, median error about one
pixel. Everything hangs on one assumed size, the front band taken as 29 m wide, which makes people in the film 1.7 m tall.
So the proportions are the film's; the metres are an estimate.

| Element | Seen in the film at | Confidence |
|---|---|---|
| Overall massing: front 30 m, depth 77 m, height 32 m | 1:36 to 2:03 | High for proportions, low for metres |
| Office block on columns, five window bands, side glass leaning in towards the top | 1:15 to 1:48 | High |
| Far wing turned towards the courtyard, end wall leaning out | 1:51 to 2:03 | High |
| Lounge box: small at the tower, opening outwards, on one dark core | 0:45 to 0:52 | High |
| Two dark bands, double-height glass, slatted steps, passage with leaning glass sides | 0:54 to 1:05, 1:30 to 1:34 | High |
| Courtyard: lawn, wells down to the parking, timber bridges, planters, palms | 0:17 to 0:31, 1:08 to 1:13 | High |
| Two flights of escalators with a landing between | 0:21, 1:13 | High |
| Shops on two levels, about 3.9 m apart | 0:17 to 0:24 | Medium |
| Parking half a level down, under the whole deck | 0:25 to 0:32 | Medium; anything lower is not shown |
| Podium terrace with planters and cafe tables | 0:46 to 0:52, 1:41 | High |
| Garden wing and open floor of the office levels | outline only, 1:51 to 2:03 | Shape high, use ours |
| Office suites, corridor, lifts | not shown | Ours, see C |
| Roof terrace | not shown | Ours, see C |

Shop names in the film are the visualiser's stand-ins, not tenants. None of them is used here.

## C. Proposed experience

- Royal Enfield showroom in ground-floor unit G-01: an example fit-out. Royal Enfield is not a tenant and has not approved it.
  Motorcycle figures are from Royal Enfield's published pages and sheets; the models are our own drawings.
- Office suites and their three interior styles, games lounge, shop fit-outs, sky lounge furniture, roof garden, parking bays and signs.
- The neighbourhood round the plot: made up, only AB Road's direction and the sun's path are real.
- Unit numbers used on the site (G-01, 401 and so on) are ours, for finding your way around, until the sanctioned plan arrives.

## When official drawings arrive

See "When the approved drawings arrive" in `README.md`, then replace the entries in this file.

## Where the page says so

- Home page, "What is on record, and what is a drawing": the three kinds side by side (`KNOWN` in `src/config/units.js`).
- Every level and place in the 3D building: its label at the foot of the panel (`SOURCES` in the same file).
- Carpet area, availability and price: "Contact developer for details" until the owner enters them at `/manage`.
