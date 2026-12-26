# SkyCast

The weather, kept by a fine watch. Turn the hand to see any hour of the next 7 days.

**[Open SkyCast](https://skycast.shrivansh.workers.dev)**

![The front of the watch, showing New Delhi](docs/front.webp)

## What it does

- **Turn the hand**, or tap an hour, to see any time in the next 7 days. The numbers are the temperature every three hours, the outer ring shows real daylight, and drops mark likely rain.
- **The glass shows the weather.** Rain runs down it, frost grows in from the rim, and after sunset the numbers glow.
- **One useful line**, such as "Rain from 3 pm, take an umbrella". It comes from plain rules, not AI.
- **Tap a detail** (rain, wind, humidity, air, sunset) and the dial shows it hour by hour.
- **Past years** turns the watch over: moving wheels, and the same date in each of the last 20 years next to today.
- **Tap the city** for a box of up to six watches, each on its own time.
- **Three watches**: Emerald, Onyx and Ivory. Each is complete, with its own gold, bezel, engraving, strap and velvet. Changing it turns the watch around once, and the new one comes back.
- °C and °F, links that open the same city at the same hour, install on a phone, and it opens offline with the last forecast.

| | |
|---|---|
| ![The back of the watch with 20 years of temperatures](docs/back.webp) | ![Six watches in a wooden box](docs/box.webp) |

![The path of the sun over one day, with the moon in the middle](docs/sky.webp)

## How it is made

TypeScript, [three.js](https://threejs.org) and Vite, with no UI framework. The whole watch is built in code: there are no 3D model files and no photos.

- `src/weather` gets the forecast and works out everything else: where the sun and moon are, the useful line, and today against the past. It knows nothing about the page.
- `src/watch` builds and draws the watch. The dial is printed on a canvas, the engraving is cut once on the graphics card, and one last shader adds the rain, frost and fog. A new day or city is uncovered by a line that travels with the hour hand.
- `src/ui` and `src/main.ts` are the words, buttons and gestures.
- `worker` is a tiny Cloudflare Worker. It serves the files and tells the page which city a visitor is roughly in, so the first visit opens there. Nothing is stored.

The 20 years come from one request: the same place asked for 20 times, each with its own week.

## Run it

```sh
npm install
npm run dev     # http://localhost:4420
npm test
npm run deploy  # to Cloudflare Workers
```

No keys are needed.

## Credits

Weather by [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Place names for "My location" by [BigDataCloud](https://www.bigdatacloud.com). The typefaces are [Gilda Display](https://github.com/etunni/gilda-display) and [Jost](https://indestructibletype.com/Jost.html) (both OFL).
