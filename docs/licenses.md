# Assets and licenses

| What | Where it comes from | License |
|---|---|---|
| All 3D models, animation, terrain, plants, buildings, clothes, furniture | Made by code in `game/world`, `game/pet`, `game/home`, `game/play` | This project |
| All textures, `game/tex` | Worked out from noise and rules by `tools/textures/make.py` and `leaves.py`. No photographs, no scans, nothing taken from elsewhere | This project |
| How light is worked out | Written for this game from published formulas: Rayleigh and Mie scattering, GGX, and the fitted curves by Karis (surface) and Narkowicz (film) | Formulas, no code or data was copied |
| All icons and coloring pages | Drawn as SVG for this game in `game/ui/icons.js` and `game/paint/pages.js` | This project |
| All music and sound effects | Written for this game, played by code in `game/audio.js`. No samples. | This project |
| The speaking voices, `game/voice/` | Made by computer for this game with VoxCPM2 by OpenBMB, and Daddy's with Qwen3-TTS by Alibaba's Qwen team, from written descriptions in `tools/voice/cast.json`. Every voice is invented. None is a recording or a copy of a real person or a known character. | Clips: this project. Both programs are Apache 2.0 and are not shipped with the game |
| three.js 0.188 | `game/vendor/three.js`, trimmed to what is used and minified | MIT, text in `game/vendor/THREE-LICENSE.txt` |
| The weather, when a parent switches it on | Asked from api.weather.gov, the National Weather Service of the United States. Nothing of it is kept in the game | Open data, free for any purpose |
| Fredoka typeface | `game/fonts/fredoka.woff2` | SIL Open Font License 1.1, text in `game/fonts/FREDOKA-OFL.txt` |

`tests/tone.m4a` is a plain tone made with ffmpeg, and `tests/made-up-picture.jpg` a few shapes drawn by a script, both for the tests. The game does not use them.

There are no pictures, sounds, models or characters from any other game, show or brand.
