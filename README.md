# Kite

A watersports game on Shaviyani Atoll in the Maldives, part of the Lyzal Air project. So far it holds the world and three kitesurfers who ride by themselves. There is no game in it yet.

To see it, serve this folder and open the page, for example `python3 -m http.server` and then http://localhost:8000. It needs WebGL 2.

## What is where

- `index.html`, `main.js`: a viewer. Fly over the atoll, jump with the map, follow a kitesurfer.
- `world.js`: starts the world. `createWorld(canvas)` gives `render(dt)`, `look(...)`, `at(X, Z)` (ground height, distance to the shore, water depth) and `riders`.
- `world/`: the map, the kitesurfers and the engine that draws them, copied from [Lyzal Air](https://github.com/dzazlan/lyzalAir). **Made by `tools/cut-map.py`: change the tool, not these files.**
- `world/kitesurfers.js`, `world/assets/life/kitesurfer.*`: the riders, their boards and kites.

## The map

Shaviyani Atoll from 5°58′ to 6°30′ north, cut through open water on every side. Beyond it is open sea. Coordinates are metres, X east and Z south, with the same zero as Lyzal Air, so a place has the same numbers in both.

To make it again from a newer Lyzal Air (which is only read):

    pip install pillow numpy
    python3 tools/cut-map.py path/to/lyzalAir

Left behind: aircraft, airports' terminals, Velana and Malé, sounds, menus, and the shark model, whose licence forbids commercial use.

## Credits

The map, islands, sea, sky and graphics are from **Kandu by apo**, used in Lyzal Air with apo's permission. They stay apo's work: please ask apo before reusing them. The kitesurfers are from Lyzal Air; their body is by the MakeHuman team (CC0). Satellite pictures contain modified Copernicus Sentinel data. Buildings, piers and streets are from OpenStreetMap contributors (ODbL) and others. The full list is in `world/data/credits.json`.
