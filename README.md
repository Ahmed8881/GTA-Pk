# GTA-Pk: Islamabad

An open-world Islamabad that runs in the browser. You start inside Faisal Mosque and can walk, run or drive across an 8.4 km square of the real city: sectors E-7 to E-9, F-5 to F-8 and G-6 to G-9, Blue Area, Centaurus, D-Chowk, the Pakistan Monument and the Margalla Hills. No missions, just the city.

## Run it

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
| H | Horn |
| R | Back to the mosque |
| K | Hide the key list |
| Esc | Pause |

## How it is made

- **Map:** `npm run map` rebuilds `public/data` from OpenStreetMap and free elevation tiles. No API key or billing account.
- **Faisal Mosque:** `src/mosque.js`, placed from its mapped 3D outline with 90 m minarets.
- **Other landmarks:** `src/landmarks.js` has Centaurus, the Pakistan Monument, Saudi Pak Tower and Parliament House.
- **The city:** `src/city.js` dresses the map with walls, gates, shops, power lines, signs, bus stops and petrol stations. `src/props.js` draws only what is near you, and `src/facades.js` keeps all building styles in one texture.
- **Everything else:** plain [Three.js](https://threejs.org). Textures, trees and everyday cars are generated in code, which keeps the download to a few megabytes.
- **Tests:** `npm test`

What is real and what is guessed: streets, building outlines and hills are real data. Most building heights are estimated, facades are generic, and about 5,200 of the 15,000 buildings are generated because nobody has mapped them yet. Shop names come from the map where it has them, but not always on the exact building. Landmark shapes are approximations.

The login is a start screen for one player, not security. Its check runs in the browser.

See [CREDITS.md](CREDITS.md) for data and model licenses.
