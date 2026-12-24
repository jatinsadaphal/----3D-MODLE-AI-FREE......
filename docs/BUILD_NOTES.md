# How it is built

Facts and where they come from: `docs/SOURCES.md`. How to run, change and publish: `README.md`.

## From the film to the model
- `blender/film_solve.json`: the architect's film, solved. 60 corners in 13 frames, cameras and corners worked out together. One size was assumed (front band 29 m), so proportions are the film's and metres an estimate.
- `blender/spec.py`: levels and lines read from that. `blender/arch.py`: walls, glass, bands, railings. `blender/tower.py`: one module per level (site, park, g, l1, l2, l3, o4 to o8, roof) and one floor plate per office level (f4 to f8). `blender/hall.py`: the showroom, in the building's own coordinates.
- `blender/view.py` renders test pictures: `blender -b --factory-startup --python blender/view.py -- <out> day|dusk|night cam,cam [width] [samples]`. Cameras `f113 f121 f035 f073 f090 f105` are the film's own, for comparing.
- Frame: Blender x across the front, y away from AB Road, z up. The page uses X = x, Y = z, Z = -y.

## What the page loads
- `public/models/building`: `building.glb`, `things.glb` (each chair, plant and car once), `things.json` (where every copy stands and how much light it gets), light maps `lamp.webp` and `day.webp`, a few surface pictures. `src/scene/building/data.json`: levels, light scales, file sizes, tops of walls.
- Node names in `building.glb`: `<module>-<s|d|x|cs|cd|cx>_<surface>`. s = surfaces with a light map, d = details lit at their corners, x = glass and lamps, c.. = the ceiling, hidden while that level is open.
- Two light maps are mixed by the hour: lamps, and daylight times the colour of the sky. Office floors have no light maps; real lamps and a small room probe light them, so one set of suites serves all five floors.

## The page, `src/scene/explore`
- `data.js`: levels, places, stops, what can be walked on, moving stairs. `offices.js`: the same for floors 4 to 8, worked out from `lib/layout.js` and the lean of the glass.
- `World.jsx` loads the building, lifts everything above the open level, keeps lamps and daylight in step. `Office.jsx` builds the suites in small steps after the building is up, moves them to the floor that is open and swaps styles. `Rig.jsx` is the camera: circle, open, swing in, walk, ride, lift, look at a motorcycle. `Tags.jsx` names and outlines. `mirrors.js` what the leaning glass shows.
- Everybody walks on a grid made from the floor rectangles minus footprints (`lib/nav.js`), one map per floor, built when first needed.
- `lib/quiet.js`: whatever is made ready ahead of time (showroom, office floors) goes in small pieces, one in a drawn frame, and stops while somebody turns the building or flies. If somebody is waiting for it, it goes on at once. New rooms should be prepared the same way: `sendPictures`, `makeShaders`, `rehearse`.
- `Pace.jsx` decides when a picture is drawn: about 72 a second while something moves, half of that when the view is left alone. Anything new that moves by itself for longer than two seconds has to count as busy there (`camera.busy`) or change the store.
- Nobody walks into an empty office. `world.office.ready(floor, style, suite)` says whether it is furnished; links keep the loading screen, the button and the lift wait (`furnished` in `Rig.jsx`). `Office.jsx` makes first what is being waited for.
- Round the whole building the camera steps aside for the panels by a share of its distance (`r.beside`) and never comes nearer than a wall (`r.keepOut`).
- State: `src/state/store.js`. mode = building, level, flying, inside or bike.
- `?debug` puts everything on `window.__prisma`; `&fixed` keeps the quality steady; `&lite` draws what a phone gets; `&no3d` shows the pictures.

## Films and pictures
`src/film/main.jsx` is a stage that plays the same scene frame by frame. `tools/film_stage.mjs` serves it, `tools/film_all.sh` records everything, `tools/plans.mjs` makes the level plans for the unit sheets, `tools/make_images.py` the light copies for the home page.

## Things learned the hard way
- A flat piece has one side. To find walls turned the wrong way, put a magenta lining behind everything and look from every stop.
- Never set a vertex or a normal from two crossing sources of light: bake with everything in place, plants last (thousands of copies slow every other step).
- Bakes take the whole graphics card. `quick` first, full only when the shapes are final.
- Keep one browser profile for the film stage, so its shaders are compiled once.
- Making reflections compiles a shader that holds everything up for most of a second. It is done behind the loading screen; a second maker of reflections with another size would do it again.
- Every change in the store draws all panels again, so progress is told in a few steps and only to somebody who is waiting.
- A test that is stopped by a time limit reports "Target crashed": that is the browser being closed, not the page.
- The older building, its films and its code are in `film-work/old`.
