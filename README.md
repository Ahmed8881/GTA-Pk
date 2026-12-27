# GTA-Pk: Islamabad

An open-world Islamabad that runs in the browser. You start inside Faisal Mosque and can walk, run or drive anywhere within about 2.6 km: Faisal Avenue, sectors E-7, F-6, F-7 and F-8, and the Pir Sohawa road up the Margalla Hills. No missions, just the city.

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
- **Everything else:** plain [Three.js](https://threejs.org). Textures, trees and everyday cars are generated in code, which keeps the download to a few megabytes.
- **Tests:** `npm test`

What is real and what is guessed: streets, building outlines and hills are real data. Most building heights are estimated, facades are generic, and about 1,700 houses in the western sectors are generated because nobody has mapped them yet.

The login is a start screen for one player, not security. Its check runs in the browser.

See [CREDITS.md](CREDITS.md) for data and model licenses.
