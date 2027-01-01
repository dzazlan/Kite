# The sound of Kite

Audio only: nothing here changes how the game rides or looks. `audio/ears.js` reads the game once a picture, `sound.js` answers.

## How it is built

```
layers of sound.js (wind, board, water, kite) ─┐
places (reef, beach, palms, boats, insects) ───┤→ 7 groups → pause → water over the ears → volume → limiter → out
motors, splashes, steps, birds ────────────────┘   (desk.js)
```

- **Wind** follows the wind that he *feels*: the true wind less his own way (`apparent()`), with gusts and the calm behind islands that the game already has. The rumble is louder in the ear turned away from the wind.
- **Board**: slow, it pushes water (`slosh`); from about 2 to 5 m/s it comes up and glides (`water_run`); the edge throws `spray` to its side. Slaps are the real short waves of `world/chop.js`: water that rises quickly under the board.
- **Kite**: under full pull it only stirs, very softly. It flutters with the bar let out, in hard turns and gusts. The lines make no sound.
- **Swells** (`createHeave()` in `world/chop.js`) tell the sound when the board meets a wave or drops behind one; soft ones are heard only now and then.
- **Places** are looked up in the map the game has (`world.at()`): where the reef lies open to the ocean within 1150 m, the nearest beach, clumps of palms within 55 m, moored boats within 45 m. Each is heard from its direction, softer and duller with distance, and further with the wind.
- **No loop is heard coming round**: each slips over to another moment of itself every half minute or so.
- **Under water** only where the game's view goes under: his own eyes in a crash, and the drone that falls in. The other cameras never dive.

## What research changed

| Found | So |
|---|---|
| Kiters say that the back edge flutters when the bar is let out and in tight turns, and not when it is sheeted in ([seabreeze.com.au](https://www.seabreeze.com.au/forums/Kitesurfing/Review/Ozone-kite-review-13-mtr-sport)) | The flutter was the wrong way round before (louder with the bar in). Now it comes with the bar out |
| In a wind tunnel, wind noise at a cyclist's ear grows with speed and is greatest in the ear turned away from the wind ([Seidman et al. 2017](https://journals.sagepub.com/doi/10.1177/0194599817715250)) | Wind follows the felt wind, its rumble sits in the lee ear |
| That noise leans strongly to the low notes ([US patent 9078482](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9078482)) | Less hiss, more body in the wind |
| Breaking waves sound through bubbles: large ones low, small ones high, together a broad rush ([surfertoday.com](https://www.surfertoday.com/surfing/why-do-waves-roar-when-they-break), [Deane](https://www.ioa.org.uk/system/files/proceedings/gb_deane_bubbles_and_the_sound_of_breaking_surf.pdf)) | The water under the board is made of real white water |
| Coral reefs crackle with snapping shrimp, mostly above about 1.5 kHz ([Bohnenstiehl et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4711987), [Kaplan & Mooney 2016](https://link.springer.com/10.1038/srep31862)) | Under water one hears a real coral reef |
| Safari's sound may stay silent after another app, and unpacking many sounds at once can close the page (WebKit bugs [276016](https://bugs.webkit.org/show_bug.cgi?id=276016), [227636](https://bugs.webkit.org/show_bug.cgi?id=227636)) | Asleep and awake again on return, and once more at a touch; recordings are read one after the other, in 24 or 32 kHz |

## Estimated, because the game does not know it

Speeds of others (from where they were); the gas of somebody else's ski (from its speed); turns of a motor (from gas and speed); the edge in the water is always the one towards the wind; night insects only where palms are near.

## Not there, and why

Rain and thunder (the game has none); herons, crested terns and noddies (no recording found whose licence allows it); a recorded kite, sail, jet ski or dhoni (none found that could be fetched; moored boats only have water lapping at them); people and machines on the islands; creaks of harness, bar and lines, on purpose.

Black-naped terns are heard (`audio/terns.js`), on the sandbank and over the lagoon, but their voice is made, not recorded: none was found that may be used. Crows are a recording.

## To test it

`?sounds` in the address shows what plays, and plays each group or short sound alone. `node --test tests/*.mjs` checks the rest.
