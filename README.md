# GTA-Pk: Lahore and Islamabad

Two Pakistani cities to walk, run and drive through, as a [Godot](https://godotengine.org) game or in the browser. You pick one after logging in, and only that one is loaded. No missions, just the city.

- **Lahore:** 3.4 km square around Azadi Chowk. You start in front of Minar-e-Pakistan. Badshahi Mosque, Hazuri Bagh, the Samadhi of Ranjit Singh, Iqbal's tomb and the front of Lahore Fort are models built to their mapped outlines. About 700 houses, cloth shops and restaurants are open: walk in, climb the stairs, step out on the roof.
- **Islamabad:** 8.4 km square from Faisal Mosque, where you start, to the Pakistan Monument: sectors E-7 to E-9, F-5 to F-8 and G-6 to G-9, Blue Area, Centaurus, D-Chowk and the Margalla Hills.

## Play the Godot version

Install Godot 4.8 (`winget install GodotEngine.GodotEngine`), then double-click `godot/play.cmd`. Or import `godot/project.godot` in Godot and press F5. A gamepad works too.

## Run it in the browser

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install
npm run dev
```

The game opens in your browser. Log in to start.

## Controls

| Key | Action |
|---|---|
| W A S D or arrows | Move, steer |
| Mouse, wheel | Look, zoom |
| Shift | Run |
| Space | Jump, handbrake |
| E | Get in or out of any car |
| V | First-person view on or off |
| T | Afternoon, sunset, night |
| H | Horn |
| R | Back to the start |
| K | Hide the key list |
| Esc | Pause |

## How it is made

- **Map:** `npm run map` rebuilds `public/data` from OpenStreetMap and free elevation tiles. No API key or billing account.
- **Faisal Mosque:** `src/mosque.js`, placed from its mapped 3D outline with 90 m minarets.
- **Other landmarks:** `src/landmarks.js` has Centaurus, the Pakistan Monument, Saudi Pak Tower and Parliament House.
- **The city:** `src/city.js` dresses the map with walls, gates, shops, power lines, signs, bus stops and petrol stations. `src/props.js` draws only what is near you, and `src/facades.js` keeps all building styles in one texture.
- **Blender models:** `tools/blender` holds Python scripts for the Lahore monuments, house fronts, furnished houses and all everyday vehicles. `node tools/blender/build.mjs [name]` rebuilds them (set `BLENDER` to the program's path).
- **Open houses:** `src/rooms.js` swaps matching buildings for ones with rooms.
- **Time of day:** `src/daylight.js`.
- **Everything else:** plain [Three.js](https://threejs.org), with textures and trees drawn in code.
- **Godot version:** `godot/scripts` is the game in GDScript, `godot/shaders` its materials. The cities in `godot/data` are saved from the finished browser version by `node tools/godot/export.mjs`, so run that again after changing a city.
- **Tests:** `npm test`, and `godot --headless --path godot -s test.gd`

What is real and what is guessed: streets, building outlines and hills are real data. Most building heights are estimated, facades are generic, and many buildings are generated because nobody has mapped them yet (about 5,200 of 15,000 in Islamabad, and most of the small houses in Lahore). Shop names come from the map where it has them, but not always on the exact building. Landmark shapes are approximations.

The login is a start screen for one player, not security. Its check runs in the browser.

See [CREDITS.md](CREDITS.md) for data and model licenses.
