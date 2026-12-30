# Animation (`/animation`)

Lines leave the map, fly to a chart and become as wide as their share. Visitors pick an area, watch and save an MP4.
The browser draws and exports, the data comes ready to use from TILDA.

## How it works

1. **Area** (`geo/area.ts`): an administrative boundary, found with Nominatim, or a circle.
2. **Data** (`loadData.ts`): one request to TILDA, `/api/radinfra/animation?dataset=bikelanes&relation=62422`
   or `&circle=lng,lat,radius`. The answer has the name, the outline and per category the amount and the lines.
3. **Numbers**: only from `amount`. TILDA measures it inside the area with the rule of the statistics (per direction
   of travel). The lines are a rough picture and must never be used to count.
4. **Scene** (`scene/createScene.ts`): start, target, width and departure of every strand, for one format and chart.
5. **Renderer** (`scene/createRenderer.ts`): `draw(context, time)` on Canvas 2D. A frame depends on the time only,
   so preview, scrubbing and export share the code.
6. **Export** (`export/exportVideo.ts`): frame by frame with [mediabunny](https://mediabunny.dev/) (WebCodecs), MP4 or WebM.

## What to change where

| Wish                              | File                                                                |
| --------------------------------- | ------------------------------------------------------------------- |
| Colors, names, order              | `sources/bikelanes.const.ts`, `sources/tasks.ts`                    |
| Position and size of all parts    | `scene/layout.ts`                                                   |
| Pace                              | `INTRO`, `OUTRO`, `FLIGHT`, `TAIL_DELAY` in `scene/createScene.ts`   |
| Path of the lines                 | `targetOf` in `scene/createScene.ts` (Bezier control points)        |
| Background, glow, stripes         | `scene/createRenderer.ts`                                           |
| Call to help, data credit         | `INVITE`, `CREDIT` in `scene/createRenderer.ts`                      |
| Example area                      | `exampleAreas` in `params.ts`                                        |
| Look of the controls              | `ui.tsx`, layout of the page in `AnimationApp.tsx`                  |
| Merge limit for small categories  | `MIN_SHARE` in `sources/bikelanes.const.ts`                         |
| Video quality                     | `FRAMES_PER_SECOND`, `BITRATE` in `export/exportVideo.ts`            |

## Adding the CQI

1. TILDA: one more `dataset` in `app/src/server/api/radinfra/getAnimationData.server.ts`, with the index in steps
   (0–19, 20–39 …) as category.
2. Here: one more `LineSource` (`sources/types.ts`), added to the theme choice in `AnimationApp.tsx` and `params.ts`.
   Colors are in `_page_karte/layers/layersCqi.ts`.

## Working with a local TILDA

`PUBLIC_TILDA_URL=http://127.0.0.1:5173 npm run dev` reads from the TILDA dev server instead of tilda-geo.de.
