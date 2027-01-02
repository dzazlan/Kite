# Kite

A watersports game on Shaviyani Atoll in the Maldives, part of the Lyzal Air project. You ride a kite in the lagoons with jumps, tricks, points and a buoy course, on a phone, a tablet or a computer. Up to three more kitesurfers ride by themselves.

To play it, serve this folder and open the page, for example `python3 -m http.server` and then http://localhost:8000. It needs WebGL 2.

## What is where

- `index.html`, `main.js`: the start screen, panels, points and camera.
- `ui/`: the controls and their look, from Jazlan's UI kit. `bar.js` is the kite bar, `kit.css` the kit's style, `game.css` what Kite adds, `screen.js` how the game stands on the screen.
- `ui/theme.js`: the name of the game, and the colours, fonts and speeds of the loading screen and menus. Change them there. `ui/rose.js` draws the compass and the title, `ui/menu.js` the menu's pages and the sliders, `ui/menu.css` how all of it looks.
- `ui/hud.css`: the look of the screen while riding, the same glass, white rims and green as the menu. Sizes and places are in the older sheets.
- `tour.js`: the film behind the main menu: slow drone shots high over Funadhoo and Farukolhu, one after the other. `SHOTS` holds where each one flies and looks. The wind of the next ride is set in front of it: turn the compass, move the slider (11 to 30 knots).
- `spots.js`: the islands with their names, and the riding points. `gear.js`: the boards and kites to choose from, and what each does on the water.
- `ui/setup.js`: the gear and spot screen. `ui/chart.js`: the map that one can drag, zoom and tap, there and during a ride. `ui/art/`: the drawing on the loading screen (cut from Jazlan's own), its contour lines (the real reefs of the atoll) and the pictures of boards and kite (taken from the game's models).
- `loading.js`: the loading screen, which starts before the world's files have arrived. `LOADING.open()`, `.set(0 to 1)`, `.say()`, `.done()`, `.fail()`.
- `rider.js`: the rules of riding: wind, kite, jumps, tricks, crashes, the kite in the water and the safety release. No drawing in it.
- `twist.js`: twisted lines. Each roll or spin lays the steering lines once round the front lines, one the other way takes the turn out again, and so does a kite loop in the roll. Riding quietly again he spins the bar by himself and the lines are clear. Never changes steering or pull. `TWIST` at the top holds the times; `world/player/lines.js` (`COIL`) draws the winding.
- `world/pace.js`: how sharp the picture is and whether every second one is left out. A coarser picture stays only when it really made it quicker, and it gets sharp again by itself. `world/gauge.js`: Settings, Graphics, Test my phone: what each part of the picture costs on this device. `camera.js`, `steady`: the camera behind stays straight behind his back. Above (`ABOVE`) keeps him and the kite the same way from the middle, looks down the wind and a little to where he goes, and is the same picture mirrored when he rides the other way. `swing` turns all cameras in one calm movement when he changes direction, `mirror` keeps the view he chose with a finger. `rescue.js`: when the phone takes the graphics memory away the game starts again by itself, with a lighter picture.
- `world/player/`: what belongs to the player, one function each, with what can be tuned at the top: `createRider()`, `createBoard()`, `createBarAndLines()`, `createKite()`. `light.js` gives their plain three.js materials the sun, sky, haze and shadows of this world.
- `ui/film.css`: the look while riding, over the kit.
- `ui/grips.js`: the two thumbs on the bar. No drawing in it. `ui/handbar.js`: the picture of the bar on the screen, drawn like the one in his hands, and how it swings (`Swing`, `SHAPE`).
- `world/data/rider.glb`: the player's rider, made in Blender by `tools/blender/`. How to change and export him: `docs/blender-rider.md`. `STANCE` in `world/kitesurfers.js` is how he stands. `ROLL` there is how much a front or back roll is slanted, so that the board swings past beside the lines, `SEAT` how near his hips come to the deck in a grab; `tests/roll.test.mjs` holds board and lines apart. The replay after a jump is `replay.js` (the tape, its times, the camera) with `record` and `play` in `world/kitesurfers.js`: it keeps the last 12 s as numbers in one block of 1.6 MB, never pictures.
- `world/player/kite.js`: the look of the player's kite. `WING` at the top holds colours, folds, how far the wind fills the cloth and how much sun comes through; `art()` draws the print with the size of the kite on it.
- `world/chop.js`: how the board feels the water: short waves of the lagoon, wakes of others, and the board on them like on a spring. `SKIM` at the top holds how strongly it answers. `HEAVE` in the same file is how the rider goes over swells and the white waves on a reef flat: lifted, light over the top, a drop and spray behind a steep one.
- `world/player/flight.js`: how the player's kite hangs on its four lines: tilt, pitch, power, splash, relaunch. `FLIGHT` at the top holds everything to be tuned. `updateKiteAndLines(delta)` in `world/player/kite.js` calls it and moves wing and lines. How far away the kite is and where in the wind it stands is still up to `rider.js`.
- `world/player/lines.js`: the four lines: tension from bar, wind window, wind and gusts, and how far each line hangs. All values to be tuned are at the top; `updateLines()` does one picture.
- `world/player/kite.js`: the kite's shape (sewn front tube, three struts, scalloped canopy, bridles) and its print, both made in code.
- `kite()` and `warp()` in `world/kitesurfers.js`: the wing of the other riders, and the one rule by which cloth, tubes and the knots of the lines give way together (its twin is in the shader). `tests/figure.test.mjs` holds them together.
- `world/trees.js`: how trees and palms look. `PLANTS` has one line for each kind (size, spread, colour, how far it is drawn), `LOD` says how near the real shapes stand. Where plants stand comes from the map, not from here. Their leaves are painted by `python3 tools/leaves.py old.webp new.webp` into `world/data/leaves.webp`.
- `dev.js`: for work on the figure, only with `?dev&seed=7` in the address: P stops, `.` is one step, O a free eye, Alt and 1 to 9 fixed places, M marks on every joint. To compare with an older state, serve that commit beside this one (`git worktree add`) and open both with the same address.
- `coach.js`: the one tip after a jump. `lesson.js`: the first lesson, step by step, and the hints for the kite in the water and the lost board. No drawing in it.
- `ui/addhome.js`: the suggestion to add the game to the home screen; `app.webmanifest` and `ui/icon` are its name and icon there.
- `camera.js`: where the cameras stand, so that rider and kite are both in the picture, and zoom and looking about.
- `wind.js`: the wind of each month, the calm behind islands, and which lagoon suits a wind.
- `course.js`: the buoy course. `map.js`: the round map, with a see-through red shade where an island takes the wind away (the same `shelter()` of `wind.js` that the kite feels), and the map of the atoll. `sound.js`: all sound, mixed live with Web Audio. It starts at once with noises it makes itself; the recordings of `recordings.js` (`world/data/sound/`, cut by `tools/sound/build.py`) take over as they come in. `audio/`: `desk.js` the groups, mixes and quality levels, `places.js` what is heard from where, `sources.js` things that stand or drive somewhere, `ears.js` between game and sound, `panel.js` the settings, `meter.js` a test view with `?sounds` in the address. All explained in `docs/sound.md`.
  - `createKiteAudio()` gives `start()` (from a tap) and `updateAudio(delta, speed, power, kiteAngle, more)`, called once a picture.
  - Nine layers play all the time (three of air, four of water, canopy, lines). Each is one of four endless noises through two filters, breathing on slow waves. `LAYERS` is the mixing desk.
  - How it answers to riding is in four small tables at the top: `JUMP` (from which height he counts as in the air), `LAND` (the splash), `BOARD` (how much the board's angle changes the spray, and the whoosh) and `SPEED`.
  - Take-off, landing, crash and a quick change of the board's angle are soft swells of the same noises.
- `ski.js`: the rules of the jet ski (gas, steering, sliding, beaches, waves), no drawing. `world/jetski.js` draws it: the hull and handlebar from `world/data/jetski.glb` (made by `tools/blender/build_jetski.py`), the seated rider, wake and spray.
- `world/lagoon.js`: the tides, and how much of the ocean's swell the reef lets into the lagoon and to the beach. The numbers and where they were measured are at the top; no drawing in it. Test: `tests/lagoon.test.mjs`.
- `world/reefs.js`: the shape of every island's reef, drawn from the satellite's reef edge: slope with spurs and grooves, pavement, pools, coral field, sand tongues. `floorAt()` in `world/shaders.js` paints the same bands
- `world/shore.js`: the waves in the lagoon and on the beaches (Settings, Water: New waves). Three things follow one another from the reef inwards: the reef's own breakers (`onFlat` in `shaders.js`, to some 250 m), then waves that are only a formula (`incSea`, next to no work), and within some 70 m of a beach a simulation on the graphics card, in a square of 75 to 130 m that goes with the eye: there they break, run up the sand, wet it and drag their foam back. It runs only while a beach is near; nothing is read back from the card on a phone; a device that stays under some 24 pictures a second does without it (`SHORE.light`). `world/lee.js`: what land and trees keep off, as a small map round the eye: no swell in Farukolhu's inner lagoon or behind an island, calmer ripples behind a wood. In a shut lagoon the ripples follow the wind: its speed, its direction and how far it has blown over the water. `lift()` tells whoever floats how high the water stands. `world/shoreglsl.js` is what sea and sand use of it in `shaders.js`; `world/froth.js` makes the foam's pictures. After three-waterworks (MIT, `world/lib/three-waterworks-LICENSE.txt`).
  - A phone allows a shader 16 textures. The sea uses 14 with it: count before adding one.
  - With the classic water nothing of it is built (`NOSHORE`). A device that cannot build it remembers that and starts again with the classic water.
- `world/wake.js`: the wake of the jet ski, some 250 m long. Its V gets narrower the faster the ski goes, as measured on real boats ([Rabaud and Moisy 2013](https://arxiv.org/abs/1304.2653)); `WAKE` at the top has the numbers.
- `wakeboard.js`: the rules of wakeboarding (the driver, the rope, the wake, edge, pop, tricks, falls), no drawing. `world/tow.js` draws the rope, handle and the standing rider. `world/vec.js`: the vector helpers both riders use.
- `online.js`: riding online, one open lagoon for up to 16 (then the next lagoon). Everybody tells name and place every 1.5 s; those within 900 m also send how they and what they ride stand, 15 times a second: kite, jet ski, wakeboard with its ski, drone (`pack`, `packCraft`). Games talk directly (WebRTC) through `lib/trystero.min.js` (Trystero 0.27.1, bundled with esbuild: `export {joinRoom} from 'trystero'`); public relays only introduce them. `guest()` and `company()` in `world/kitesurfers.js` draw the nearest, whatever the player himself is on: eight figures, a wakeboarder and his driver are two; `world/quad.js` is the drone. The rest are on the map and in the list. The wind is worked out from the date, so it is the same for all.
- `world/swim.js`: how the rider lies in the water without his board: floating, dragged down the wind on his belly, on his side with one arm as a fin to fetch the board, and pulled out by the hook with too much bar. `soaked()` in `world/kitesurfers.js` is the water that goes with it.
- `board.js`: the ranking of those who are online together (panel Ride online, and the place in the button "3 online · 2nd"). Each rider's best five landings with the kite since he went online, in the wind that all share; lessons and a wind of one's own do not count. Points go with the line that tells name and place (`p`, and `e` for Kite assist), at once when they change. Nothing is stored: whoever goes offline takes his points with him.
- `voice.js`: voice chat over the same connections, off until one turns it on. Near me: within 300 m. Everyone: also farther, among those who chose it. Who is out of reach, hidden or has voice off is sent nothing. An iPhone cannot turn a voice down with the distance: there it is full or nothing. What an iPhone needs besides stands at the top of `voice.js`: one player for each voice that stays, the two sides start one after the other, `audioSession`. The panel says for everybody whether sound arrives, and can start the voices anew.
- `node tools/make-test.mjs`: makes `test/`, a copy of the code to try things out beside the live game. It uses the live game's `world/data` and keeps its own settings.
- `islands.js`: finds the islands in the atoll's chart and remembers which ones were visited.
- `world.js`: puts the riders and the wind into the world. `world/stage.js` gives the riders this world's light, shadows, gusts and wakes.
- `world/sky.js`: the sky picture that the rider, his bar and his kite mirror, made when the game starts.
- `world/`: our own Shaviyani Atoll and what draws it. `world/kitesurfers.js` is the riders, their boards and kites, from Lyzal Air.

Tests: `node --test tests/*.test.mjs`.

## Controls

Two thumbs, anywhere on the lower half of the picture, hold the two ends of the bar (`ui/grips.js`). One end nearer than the other turns the kite to that side; both nearer is power, both away takes it out. The kite stays where it is left and pulls to its side; flown over to the other side it turns him round. Letting go slides the bar away and never drops the kite. Each hand moves only its own end: one hand can pull or push its end alone, and an end that is let go swings out on its line, which turns the kite. A thumb pushed sideways steers too. Held hard the way he rides, the bar takes the kite low and him off downwind.

To jump, send the kite up quickly and pull both ends in when it is overhead. In the air the board's stick turns him, and a quick tap grabs the board. The orange handle over the chicken loop at the bottom of the bar is the safety release: pushed up, it drops the kite. The orange handle on the line above the bar is the depower trim: pulled down the kite pulls less at every place of the bar, down to half, pushed up it has all of its power. When the board is lost, RESET over the board's stick puts it back on his feet.

The small stick in the corner (left or right, Settings) is the board. Down leans him back over his heels: more of the kite's pull becomes speed, and the lines load up, as long as he likes. Sideways turns the board up or down the wind. Up stands him on a flat board, which runs downwind. With the kite sent up, letting go of a loaded lean is the jump; thrown from down to up it is a small pop. In the air it turns his body for as long as it is pushed (down backwards, up forwards, sideways round): let go in time he comes upright, pushed the other way the turn slows, still turning at the water he crashes. The kite flown to the other side in the air and dived there lands him riding the other way. While that thumb is on the stick, the other hand holds the bar in the middle. The see-through board on the stick (`ui/deck.js`) is his board from above, with the wind blowing up the picture. Keys: Shift leans, F is flat.

On the screen while riding are the speed with a thin line that marks the ride's best, the wind, time and distance, and one dial (`map.js`), on which a dotted track shows where he has been: the near waters with the wind blowing up it, and round them a ring, on its upper half the kite as on a clock (12 is overhead, red is where it pulls most), on the lower half how hard it pulls. In the rider's view the bar is the one in his hands; from outside a picture of the bar shows how it is held. Settings can hide all this, set how clearly the bar shows, show the gusts as darker, rippled patches on the sea (`gusts` in `world/stage.js`, off to begin with), and switch Auto-Park off: then a kite off the middle sinks, and the upper line has to hold it.

The first time, the game starts with the camera above; after that with the one chosen last. Cameras: the rider's view, side, behind, above, a drone that circles him, and close, where he fills a third of the picture. Fly around in the menu is a drone tour of Funadhoo until one touches the picture. Every picture first moves the riders and then puts the camera where they are now (`frame` in `main.js`). When a device cannot hold 60 pictures a second even with a coarser picture, every second one is left out, for an even 30 (`pace` in `world/world.js`). On the upper half of the picture one finger turns the camera, two push the picture and zoom; the buttons under the map zoom and bring it back. In the classic controls and on the jet ski the whole picture does this.

**Learn to kite** (`lesson.js`) has 12 steps in the order of kite schools: the clock, power, release, relaunch, body drag to the board, water start, stop, the other way, upwind, turning round at speed. A step ends only when the pupil has done it. `tests/lesson.test.mjs` rides it with a pupil who does just what the hints say.

**Relaunch**: the end that is pulled takes the kite to that side until it stands on its tip at the edge of the wind; there only the other end, the upper tip's, lifts it. With help it does so by itself when the bar is let go, never against the bar. **Toeside**: the stick held down the wind carves him round at speed; let go, he slides the board back under him.

**One-handed** (`onehand.js`, `ui/onepad.js`; main menu or Settings, Controls) takes the place of the classic buttons: a joystick says where to go and may be let go, JUMP is held and released, BLIND and FLIP turn him, and the tricks that fit the height of the jump come up as small buttons. Kite, power, edge, take-off, landing and relaunch are done for him, and a trick that cannot be finished is not begun. In light wind he works the kite down and up in waves, which makes it pull harder (`WAVES` in `onehand.js`, `PUMP` in `rider.js`; the real bar has neither). Keys, in both: A D W S, Q E, Space, 1 to 7, R, C, Esc.

A phone plays upright and a tablet lying down, also when the device is held the other way. Settings, Screen changes that. Where a phone's browser shows the page smaller (Safari's page zoom, a "desktop website"), the page counts as wider than the screen and would get the tablet's menu: `shrunkBy` in `ui/screen.js` finds that out and brings the phone's size back.

### Jet ski

**Explore by jet ski** in the menu, or Jet ski in the pause panel. Hold GAS, the stick steers, BRAKE slows down and, standing still, backs off a beach. Without gas it hardly steers, as a real one. Keys: W or up gas, S or down or Space brake, A and D or left and right steer. The orange dot on the round map is the nearest island not yet visited; it counts within 130 m of its beach. The big map shows them all.

### Wakeboard

The jet ski has a driver and pulls you on a 15 m rope, short because its wake is only steep close behind it. The stick is the board's edge, BEND your knees.

- **Start**: hold BEND and stay in a ball. The driver goes, the board comes up. Let go when it runs, not before.
- **Jump**: ride out wide over the wake, hold BEND, turn back and lean harder and harder. Let go on top of the wake (BEND lights up). A loaded rope and a late, tall stand give height, a flat approach gives none. About 1.8 m and wake to wake at 30 km/h.
- **In the air**: stick to the middle first, then sideways spins, down or up flips. BEND grabs the board. Stop turning before you land, and bend your knees.
- **Falls** have reasons, and the game says which: up too soon, a jerk of the slack rope, an edge across the way, too hard, in the middle of a flip. The driver then comes round with the rope.
- **Driver**: he does laps in the lagoon and never leaves it (`basin` in `wakeboard.js` finds the water that hangs together). Thumb up and down, 20 to 38 km/h. Slow is soft and low, fast is firm.
- Keys: A and D, W and S or arrows, Space to bend, E and Q for the thumbs.

### Drone

**Drone** and **FPV drone** in the menu under Challenges, or in the pause panel. It takes off from the beach nearest to the riding place. The sticks are those of a DJI remote in Mode 2 (Settings changes to Mode 1 or 3): left is height and turning, right is forward, back and sideways. The filming drone has C, N and S (6, 12, 16 m/s, as the Mini 4 Pro), hovers when let go, brakes before trees and houses except in S, and its camera tilts and zooms. The FPV drone has N, S and M (8, 16, 27 m/s, as the Avata 2); in M it is flown by hand, with rolls and flips, and the throttle stays where it is left. HOME flies back at 30 m, BRAKE holds still. A game pad works too.

`drone.js`: the rules, no drawing. `world/solids.js`: every tree, house, mast and boat it can hit, from the data that draws them. `ui/thumb.js`: the two sticks.

## How riding works

- **Pull** grows with the square of the wind, and with the size of the kite and how far the bar is in. A 9 m² kite is right for about 24 knots, a 15 m² for about 14. Too little and he cannot ride; too much for too long and he is thrown.
- **The kite** flies where its nose points on a ball round the rider, 18 to 27 m away (Settings). At the edge of the wind it hangs still; sent across, it starts slowly, dips into the wind, races through the middle with more pull and swoops up again. Big kites and long lines are slower. Fallen into the water it rolls on to a wing tip, drifts to the edge of the wind and climbs from there ([how it is done](https://surfertoday.com/kiteboarding/how-to-water-relaunch-a-kiteboarding-kite)).
- **Jumps** need speed, the kite over his head and the right moment: JUMP turns green. Too early is low, too late loses the tension.
- **In the water** he weighs little. With the bar out nothing pulls and he floats. A kite overhead with the bar in lifts him out to the waist; swung through the wind it yanks him down the wind, in strong wind clear of the water, and he falls back in. Up the wind half a bar works best, all of it drags him off ([body dragging](https://thekitespot.com/how-to-upwind-body-drag/)).
- **The bar on the board**: right out he slows and sinks. Held in all the way in too little wind the kite stalls and, without assistance, falls back into the water. With the bar out the kite turns slowly ([why kites stall](https://www.seabreeze.com.au/forums/Kitesurfing/General/Kite-Stalling), [the kite at 12](https://www.ikointl.com/blog/no-kite-12), [water start](https://www.seabreeze.com.au/Articles/Kitesurfing/The-Waterstart-Board-First-Then-Stand)).
- **Tricks** need time in the air. A flip takes 1.3 seconds and has to be finished; one hand stays on the bar; the board has to be back on the feet; a kite loop pulls down and sideways, so it needs height.
- **Landings** are soft when the kite is dived in the last second (DIVE, a fifth more points and speed kept); dived sooner its lift is gone. Assisted riding dives a little by itself, without the bonus. Without assistance steering the way he rides does the same. Hard ones halve the points or are crashes. After a slam the kite lies in the water, and holding the bar to one side brings it up.
- **A lost board** floats away after a hard crash, slowly drifting with the wind. The kite drags him through the water to its side; leaning on the edge takes him up the wind. He picks the board up when he reaches it. With assistance a boat brings it after 75 seconds.
- **The beach.** Ride up to the sand and he steps off, the board under his arm. The board stick walks him (arrow keys), as seen by the camera. To launch, wade in to the knees and steer the kite to one side. In the lesson the kite still turns before the beach.
- **Jump start.** Near the water, with the wind along the beach or out to sea, he can leap straight off the sand: stand still, hold JUMP and let go when the button lights up. With the bar controls: kite to one side, send it up quickly, both ends in when it is overhead.
- **Kite assist** leads clear of the sand after a beach launch, lets the bar out in gusts, dives the kite and brings it up from the water. It does not save a trick begun too late.

### Birds

`birds.js` says which bird lives where, how many come together, what they do and how they get out of the way; `world/birds.js` draws them.

| Who | Where | How many |
| --- | --- | --- |
| Grey heron (Alhi maakanaa) | Ankle-deep water along the beaches; stands still, strikes, flies off slowly | 1 or 2 |
| House crow (Kaalhu) | Beach and village | 2 to 4 |
| Common sandpiper (Findhana) | The water's edge, its tail always going up and down; flies off low over the water | 1, seldom 2 |
| Black-naped tern (Kiru dhooni) | On the bare sandbank by the reef between Funadhoo and Farukolhu, head to wind; walk up to them and they all rise and settle again where it is quiet | about 44, on phones about 30 |
| Black-naped tern | Fishing over the lagoon: hovers, dives, comes up again | 3 to 6 |
| Great crested tern (Bodu gaadhooni) | Lagoon and reef | 1 to 3 |
| Noddy (Maaranga, Kurangi) | Low over deep water | 3 to 6, December to March 11 to 16 |

Ghost crabs (`crabs.js`) live in holes on the beaches of every island, very small and not often met: they run sideways, and are down the hole as soon as somebody comes near. More of them are out at night.

At night only the heron, the sandpiper and the terns of the sandbank are there. `world/data/birds.bin` is made by `tools/blender/build_birds.py`, `crab.bin` by `build_crab.py`, `fish.glb` by `build_fish.py`.

### Marine life

`sealife.js` says which animal lives where, how often one meets it and how it moves; `world/sealife.js` draws it through the water. Nobody is met all the time: after one meeting it takes about a minute or two before there can be a next one, and then it is a matter of luck. There is never more than one kind at once.

| Who | Where | How many |
| --- | --- | --- |
| Turtle | Reefs, and now and then the lagoon; comes up to breathe about once a minute | 1 |
| Stingray (pink whipray) | Shallow sand near a beach; often lies still until one comes near | 1 or 2 |
| Spotted eagle ray | The lagoons of Funadhoo and Farukolhu, often; elsewhere sandy lagoon and channels, seldom; leaps now and then | 1 to 3 |
| Dolphins | Deep water inside the atoll and its channels, never the shallow lagoon; come alongside | 4 to 8 |
| Reef manta | The channels between the islands, all year; seldom the reef's slope: west side of the atoll from December to March, east side the rest of the year | 1 or 2 |
| Bluefin trevally | Along the reef, and in the lagoon now and then | 1 to 3 |
| Young trevally | Shallow sand in the lagoon | 4 to 9 |
| Needlefish | Right under the surface; seldom met; skips away over the water when frightened | 1 to 3 |
| Baby blacktip reef shark | Knee-deep water and less, right along the beaches | 1 to 4 |
| Blacktip reef shark | Along the beaches and over the reef flat; shy | 1 to 4 |
| Flying fish | Blue water inside the atoll and out; break out ahead of a board and glide 30 to 60 m | 5 to 10 |

These are always there, at the same places, near the eye:

| What | Where |
| --- | --- |
| Corals: staghorn, table and finger Acropora, Porites, brain coral, cauliflower coral, blue coral, mushroom coral | Only where the satellite's picture is really dark: the reef and the dark heads in the lagoons. White sand stays bare |
| Sea grass | One small meadow in the dark patch in the lagoon between Funadhoo and Farukolhu; turtles graze there |
| Balls of bait fish | Off the outer reef, in some places; never in the lagoon. The ball opens when one rides through |
| Small giant clam | Reef |
| Sea cucumber (lollyfish) | Beside the dark patches in the lagoon |
| Schools of convict surgeonfish, powder blue surgeonfish, bluestripe snapper and fusiliers; Moorish idols and parrotfish in ones to threes | Reef; over the dark heads of the lagoon now and then some convicts. They swim aside when one comes near |

At night plankton glows in the wake of a board and where the waves run up the beach. What a wave leaves on the wet sand glows on for some ten seconds. Colours and the way a flash fades into an afterglow are taken from [Glowing Plankton](https://github.com/Aureliengmz/Glowing-plankton) by Lumaris (MIT, `world/lib/glowing-plankton-LICENSE`).

They get out of the way of boards and jet skis. What the places follow: [dolphins](https://journal.iwc.int/index.php/jcrm/article/download/745/468), [turtles](https://www.mdpi.com/2076-2615/16/2/307), [mantas](https://pmc.ncbi.nlm.nih.gov/articles/PMC8221513), [eagle rays](https://resortlife.travel/marine-life/spotted-eagle-ray), [whiprays](https://en.wikipedia.org/wiki/Pink_whipray), [corals](https://peerj.com/articles/16071), [more corals](https://pmc.ncbi.nlm.nih.gov/articles/PMC5046149), [coral kinds](https://cococollection.com/news/post/identifying-types-of-corals-at-coco-bodu-hithi), [sharks](https://www.floridamuseum.ufl.edu/fish/discover/species-profiles/carcharhinus-melanopterus), [flying fish](https://en.wikipedia.org/wiki/Flyingfish), [reef fish](https://www.dreamingofmaldives.com/10-common-fishes-you-will-meet-while-snorkeling-in-maldives/), [sea cucumbers](https://www.fao.org/4/X5623E/x5623e0n.htm), [clams](https://www.fao.org/4/ae451e/ae451e00.htm). How often one meets them is a choice for the game.

The numbers of the riding are choices for the game. What they follow: [jumping](https://www.iksurfmag.com/technique/beginner/jumping/), [landings and kite sizes](https://elitewatersports.com/blogs/tips-and-tricks/kiteboarding-jump-landing-transition-tips), [kite loops](https://www.iksurfmag.com/technique/advanced/back-roll-kite-loop-grab).

## The wind

Each ride has the wind of the month chosen in the menu. Its direction is the one measured most often in that month at Hanimaadhoo, the nearest weather station (north of the atoll), in one of four years: [2017](https://statisticsmaldives.gov.mv/yearbook/2018/wp-content/uploads/sites/5/2018/03/1.3.pdf), [2021](https://statisticsmaldives.gov.mv/yearbook/2022/wp-content/uploads/sites/9/2022/12/1.3.pdf), [2022](https://statisticsmaldives.gov.mv/yearbook/2023/wp-content/uploads/sites/10/2023/03/1.3.pdf) and [2025](https://statisticsmaldives.gov.mv/yearbook/2026/wp-content/uploads/sites/13/2026/04/1.3.pdf) (Maldives Meteorological Service, Statistical Yearbook of Maldives, table 1.3). So it is easterly in December and westerly from May to October.

The strength is a choice for the game. The measured means are 4 to 9 knots, with nights and calms in them, too little to ride in. A good day is put 10.5 knots above the mean of its month.

## The world

Coordinates are metres, X east and Z south, with the same zero as Lyzal Air. The files hold only the shape of the islands, depth, where plants grow and where reefs end (`world/data/tiles.json`, `atoll.webp`). `world/cells.js` makes sand, coral, plants and rocks from that near the player. Funadhoo and Farukolhu have finer drawings of their own (`world/data/home`). Bis Huraa, the small rocky island on the reef flat east of Funadhoo, was added to them by `tools/bishuraa.py`.

The reef stops the ocean's waves, so one rides inside the atoll and behind the reefs. The rider turns back where the ocean breaks.

`tools/trace.py` and `tools/enc.py` show how the shapes were traced. They are kept as a record: their paths are those of the machine they ran on.

## Credits

The animals and corals are based on these models from Sketchfab, changed for this game (lighter, one colour per point, no skeletons), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): [“Dolphin - animated - marine mammals series”](https://sketchfab.com/3d-models/f4abb460956240f98b7a6f19cc3037a1) by nolanfa, [“Sea Turtle Lowpoly Animated”](https://sketchfab.com/3d-models/ea29d144296245c4bab3484575f2ffca) by kenchoo, itself after [“Sea turtle”](https://skfb.ly/oKOFS) by C.J. Goldman, [“Eagle_Ray_fbx”](https://sketchfab.com/3d-models/4059955831124746b0dd578c534e61ef) by Minambiente_Col, [“Common Stingray”](https://sketchfab.com/3d-models/87fc0c78eafa4a9f95b5739d9b9a23c0) by ianchrisjohn, [“Brain Coral”](https://sketchfab.com/3d-models/ec4b103c02c541998246dc30d4e45139) by wattinstitution, [“Acropora digitifera A001”](https://sketchfab.com/3d-models/239d9b0274724764ba1ccbc43ffa4ca4) by renataferrari. “Acropora cervicornis” is by the Smithsonian (CC0). The manta, and everything in `reef.glb` (shark, flying fish, reef fish, and the other corals, clam and sea cucumber), was made for this game with `tools/blender/build_reef.py`.

The birds are based on “Grey Heron”, “Common Tern” and “Crow” by [vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed for this game: much lighter, one colour per point, a longer bill for the heron, a grey neck for the crow; the tern was recoloured and reshaped into the black-naped tern, the crested tern, the noddy and the common sandpiper.

The ghost crab is based on “Crab” by [vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), made lighter and pale.

The needlefish, trevallies, pennant coralfish and dwarf monocle bream come from scans by [ffish.asia / floraZia.com](https://sketchfab.com/ffishAsia-and-floraZia), CC0: Hound Needlefish, Japanese Jack Mackerel (made deeper and coloured as a bluefin trevally), Pennant Coralfish, Rosy Dwarf Monocle Bream.

### Sounds

Every recording, who made it and its licence: [AUDIO_CREDITS.md](AUDIO_CREDITS.md). How the sound works and why: [docs/sound.md](docs/sound.md).

The jet ski is based on [“2012 Sea-Doo GTI SE 130”](https://sketchfab.com/3d-models/d7b3e903d7dc43a694720bd347f4fadf) by boatusfoundation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed for this game: lighter, without its lettering.

The kitesurfers are from Lyzal Air; their body is by the MakeHuman team (CC0). The player's rider is based on ["Man Player"](https://sketchfab.com/3d-models/man-player-4c7133dbb06e4136891d59231372d818) by RiverofCreative, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed: posed, dyed, made lighter, with the feet and harness of the earlier MakeHuman rider (CC0, from the npm package ara3d-data). Shoreline and buildings of Funadhoo © OpenStreetMap contributors (ODbL). Contains modified Copernicus Sentinel data 2023-2026. The player's kite is based on ["Kitesurf"](https://sketchfab.com/3d-models/kitesurf-3ec74a37b645463d922ac573e50100c8) by gustavodillv, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed: made smaller and simpler, with a new print. Island names: Wikipedia and [Atolls of Maldives](https://atollsofmaldives.gov.mv). The fonts Anton and Figtree are under the SIL Open Font License (texts in `ui/fonts/`). three.js is under the MIT licence (`world/lib/three-LICENSE`). The Draco decoder in `world/lib/draco/` is by Google (Apache 2.0).
