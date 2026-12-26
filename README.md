# Kite

A watersports game on Shaviyani Atoll in the Maldives, part of the Lyzal Air project. You ride a kite in the lagoons round Funadhoo, with jumps, tricks and points, on a phone held either way, a tablet or a computer. Three more kitesurfers ride by themselves.

To play it, serve this folder and open the page, for example `python3 -m http.server` and then http://localhost:8000. It needs WebGL 2.

## What is where

- `index.html`, `style.css`, `main.js`: the menu, the controls, camera and points, and a free flight over the atoll. The look and the points are those of Lyzal Air 10.22.0.
- `wind.js`: the wind of each month, the calm behind islands, and which lagoon suits a wind. Test: `node --test tests/wind.test.mjs`.
- `sound.js`: wind and water, made from noise.
- `world.js`: starts the world. `createWorld(canvas)` gives `render(dt)`, `look(...)`, `at(X, Z)` (ground height, distance to the shore, water depth), `setWind(...)` and `kites`.
- `world/`: the map, the kitesurfers and the engine that draws them, copied from [Lyzal Air](https://github.com/dzazlan/lyzalAir). **Made by `tools/cut-map.py`: change the tool, not these files.**
- `world/kitesurfers.js`, `world/assets/life/kitesurfer.*`: the riders, their boards and kites. The player's riding, jumps and tricks are here too (`ride`, `pilot`, `touch`, `TRICKS`), as Lyzal Air has them.

## The wind

Each ride has the wind of the month chosen in the menu. Its direction is the one measured most often in that month at Hanimaadhoo, the nearest weather station (north of the atoll), in one of four years: [2017](https://statisticsmaldives.gov.mv/yearbook/2018/wp-content/uploads/sites/5/2018/03/1.3.pdf), [2021](https://statisticsmaldives.gov.mv/yearbook/2022/wp-content/uploads/sites/9/2022/12/1.3.pdf), [2022](https://statisticsmaldives.gov.mv/yearbook/2023/wp-content/uploads/sites/10/2023/03/1.3.pdf) and [2025](https://statisticsmaldives.gov.mv/yearbook/2026/wp-content/uploads/sites/13/2026/04/1.3.pdf) (Maldives Meteorological Service, Statistical Yearbook of Maldives, table 1.3). So it is easterly in December and westerly from May to October.

The strength is a choice for the game. The measured means are 4 to 9 knots, with nights and calms in them, too little to ride in. A good day is put 10.5 knots above the mean of its month.

## The map

Shaviyani Atoll from 5°58′ to 6°30′ north, cut through open water on every side. Beyond it is open sea. Coordinates are metres, X east and Z south, with the same zero as Lyzal Air, so a place has the same numbers in both.

To make it again from a newer Lyzal Air (which is only read):

    pip install pillow numpy
    python3 tools/cut-map.py path/to/lyzalAir

Left behind: aircraft, airports' terminals, Velana and Malé, sounds, menus, and the shark model, whose licence forbids commercial use.

## Credits

The map, islands, sea, sky and graphics are from **Kandu by apo**, used in Lyzal Air with apo's permission. They stay apo's work: please ask apo before reusing them. The kitesurfers are from Lyzal Air; their body is by the MakeHuman team (CC0). Satellite pictures contain modified Copernicus Sentinel data. Buildings, piers and streets are from OpenStreetMap contributors (ODbL) and others. The full list is in `world/data/credits.json`.
