# Kite

A watersports game on Shaviyani Atoll in the Maldives, part of the Lyzal Air project. You ride a kite in the lagoons with jumps, tricks, points and a buoy course, on a phone, a tablet or a computer. Up to three more kitesurfers ride by themselves.

To play it, serve this folder and open the page, for example `python3 -m http.server` and then http://localhost:8000. It needs WebGL 2.

## What is where

- `index.html`, `main.js`: the start screen, panels, points and camera.
- `ui/`: the controls and their look, from Jazlan's KanduKite UI kit. `bar.js` is the kite bar, `kit.css` the kit's style, `game.css` what Kite adds, `screen.js` how the game stands on the screen.
- `loading.js`: the loading screen, which starts before the world's files have arrived.
- `rider.js`: the rules of riding: wind, kite, jumps, tricks, crashes, the kite in the water and the safety release. No drawing in it.
- `world/gear.js`: the bar as one sees it in the rider's view.
- `ui/film.css`: the look while riding, over the kit.
- `coach.js`: the one tip after a jump.
- `wind.js`: the wind of each month, the calm behind islands, and which lagoon suits a wind.
- `course.js`: the buoy course. `map.js`: the round map and the map of the atoll. `sound.js`: wind and water, made from noise.
- `world.js`: puts the riders and the wind into the world. `world/stage.js` gives the riders this world's light, shadows, gusts and wakes.
- `world/`: our own Shaviyani Atoll and what draws it. `world/kitesurfers.js` is the riders, their boards and kites, from Lyzal Air.

Tests: `node --test tests/*.test.mjs`.

## Controls

The bar flies the kite and the kite pulls the rider. Turn the bar right and the kite flies right, straighten it and the kite stays where it is; overhead it does not pull along, and flown to the other side it turns him round. In the rider's view a finger anywhere on the picture holds the bar in his hands; the other views have a bar on the screen. Down is more power, up is less. Hold UPWIND to climb against the wind. Hold JUMP and let go when it is green; in the air it becomes DIVE, pressed when green for a soft landing. Trick buttons appear in the air. RELEASE drops the kite and ends its pull. Keys: A D W S, Q E, Space, 1 to 7, R, C, Esc.

A phone plays upright and a tablet lying down, also when the device is held the other way. Settings, Screen changes that.

## How riding works

- **Pull** grows with the square of the wind, and with the size of the kite and how far the bar is in. A 9 m² kite is right for about 24 knots, a 15 m² for about 14. Too little and he cannot ride; too much for too long and he is thrown.
- **Jumps** need speed, the kite over his head and the right moment: JUMP turns green. Too early is low, too late loses the tension.
- **Tricks** need time in the air. A flip takes 1.3 seconds and has to be finished; one hand stays on the bar; the board has to be back on the feet; a kite loop pulls down and sideways, so it needs height.
- **Landings** are soft when the kite is dived in the last second (DIVE, a fifth more points and speed kept); dived sooner its lift is gone. Assisted riding dives a little by itself, without the bonus. Without assistance steering the way he rides does the same. Hard ones halve the points or are crashes. After a slam the kite lies in the water, and holding the bar to one side brings it up.
- **Kite assist** turns before the beach, lets the bar out in gusts, dives the kite and brings it up from the water. It does not save a trick begun too late.

The numbers are choices for the game. What they follow: [jumping](https://www.iksurfmag.com/technique/beginner/jumping/), [landings and kite sizes](https://elitewatersports.com/blogs/tips-and-tricks/kiteboarding-jump-landing-transition-tips), [kite loops](https://www.iksurfmag.com/technique/advanced/back-roll-kite-loop-grab).

## The wind

Each ride has the wind of the month chosen in the menu. Its direction is the one measured most often in that month at Hanimaadhoo, the nearest weather station (north of the atoll), in one of four years: [2017](https://statisticsmaldives.gov.mv/yearbook/2018/wp-content/uploads/sites/5/2018/03/1.3.pdf), [2021](https://statisticsmaldives.gov.mv/yearbook/2022/wp-content/uploads/sites/9/2022/12/1.3.pdf), [2022](https://statisticsmaldives.gov.mv/yearbook/2023/wp-content/uploads/sites/10/2023/03/1.3.pdf) and [2025](https://statisticsmaldives.gov.mv/yearbook/2026/wp-content/uploads/sites/13/2026/04/1.3.pdf) (Maldives Meteorological Service, Statistical Yearbook of Maldives, table 1.3). So it is easterly in December and westerly from May to October.

The strength is a choice for the game. The measured means are 4 to 9 knots, with nights and calms in them, too little to ride in. A good day is put 10.5 knots above the mean of its month.

## The world

Coordinates are metres, X east and Z south, with the same zero as Lyzal Air. The files hold only the shape of the islands, depth, where plants grow and where reefs end (`world/data/tiles.json`, `atoll.webp`). `world/cells.js` makes sand, coral, plants and rocks from that near the player. Funadhoo and Farukolhu have finer drawings of their own (`world/data/home`).

The reef stops the ocean's waves, so one rides inside the atoll and behind the reefs. The rider turns back where the ocean breaks.

`tools/trace.py` and `tools/enc.py` show how the shapes were traced. They are kept as a record: their paths are those of the machine they ran on.

## Credits

Island shapes were traced with the map of **Kandu by apo** as a guide, with apo's permission; none of its engine, graphics or map files are in here. The kitesurfers are from Lyzal Air; their body is by the MakeHuman team (CC0). Shoreline and buildings of Funadhoo © OpenStreetMap contributors (ODbL). Contains modified Copernicus Sentinel data 2023-2026. The font Anton is under the SIL Open Font License (`ui/fonts/anton-OFL.txt`). three.js is under the MIT licence (`world/lib/three-LICENSE`).
