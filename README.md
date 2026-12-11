# D&D Map Creator

A free, minimal map maker for tabletop games that runs in the browser. You draw dungeon rooms (walls and hatching are added automatically), paint outdoor terrain, drag doors, stairs and uploaded assets onto the map, and print it on **A4, A3, US Letter or US Legal** paper.

## Features
- **Rooms with automatic walls:** drag a rectangle with the Room tool, or paint with the Brush (½, 1, 2 or 3 squares; ½ is for narrow corridors and detail). Walls and cross-hatching are drawn for you.
- **Terrain:** dungeon floor, grass, dirt, water, stone, wood, snow and ice.
- **Drag and drop elements:**
  - *Dungeon:* doors, double doors, secret doors, stairs, pillars, traps, statues, rubble, altar, sarcophagus, throne, brazier, pit, spider web, bones, magic circle, treasure, ladder, cage, fountain, weapon rack, lever, portcullis, spike trap, pressure plate, teleport rune, stalagmites, chains, torch, sewer grate, open chest, tombstone and grave.
  - *Nature:* trees, small trees, pine trees, dead trees, bushes, rocks, boulders, stones, logs, stumps, flowers, tall grass, mushrooms, crystals, lily pads, palm trees, cacti, hedges, crop fields, cave entrances, standing stones and puddles.
  - *Winter & Christmas:* Christmas tree, Christmas lights, presents, wreath, candy cane, snowman, sleigh, fireplace with stockings, gingerbread house, snowy trees, pines, bushes, rocks and boulders, snowy house, snowdrift, snowballs, frozen pond, igloo and falling snow.
  - *Buildings:* houses, huts, tents, wells, fences, bridges, towers, windmills, market stalls, docks and signposts.
  - *Props:* chests, barrels, crates, campfires, tables, chairs, benches, beds, bookshelves, rugs, cauldrons, anvils, sacks, candles, hay bales, carts, rowboats, desks, wardrobes, potion shelves and lanterns.
  - *Tokens:* hero, monster and NPC tokens (1 square = Medium; resize for Large or Huge).
  - Built-in elements are drawn in code, so they print sharply at any size, and each copy is slightly different. Admins can also upload their own images.
  - Elements snap to the grid, and doors snap onto walls. Hold **Alt** to place freely.
  - You can move, resize (Shift keeps the shape), rotate, flip, duplicate and layer them.
- **Layers:** every placed element is a layer in the **Layers** tab. Drag rows to change which is on top, double-click to rename, hide (hidden layers don't print) or lock (locked layers can't be moved by accident). Type exact X / Y / width / height / rotation in squares.
- **1-inch grid** with an opacity slider (0–100 %), used both on screen and in print.
- **½-square grid:** optional dashed lines every half square, with their own opacity slider (0 % = off). Shown on screen and in print.
- **Page guide:** pick A4, A3, Letter or Legal in the toolbar and the printed pages are outlined on the map at 1 inch per square. The frame stays where it is while you draw; use **Move** (P) to drag it or **Center** to fit it around the map, and the PDF prints exactly those pages. It's green when everything fits on one sheet and orange with page labels when it doesn't. It also tells you which paper size would fit the map on one sheet. Export / Print starts with the same paper.
- **Print export:**
  - *Battle map:* exactly 1 inch per square, split across pages with crop marks and page labels (A1, A2…).
  - *Fit to one page.*
  - *Borderless:* no margins, crop marks or labels. The map runs to the edge of the sheet, so more fits on a page and battle-map sheets butt together without trimming. Your printer has to support borderless printing (switch it on in the print dialog), otherwise it trims a few millimetres at each edge. The same checkbox is in the page guide, so the guide shows the full-sheet pages.
  - PDF or PNG.
  - *Choose pages:* click pages in the preview to skip them, e.g. to reprint just one sheet. Pages keep their labels so they still fit with the rest.
- **Save/Open** the map as a `.dmap.json` file. It also autosaves in the browser.
- **Undo/redo** and keyboard shortcuts (press **?** in the app).

## Run locally
```bash
npm install
cp .env.example .env      # fill in your values (see below)
npm run dev               # http://localhost:5173
```
`npm run dev` also serves the admin API locally, so the Vercel CLI isn't needed for development.

Other scripts: `npm test` runs the unit tests, and `npm run build` type-checks and builds the production files into `dist/`.

## Uploaded assets (Cloudinary)
Admins upload images at **`/#/admin`** and every user then sees them in the Elements panel. Users don't need accounts.

### One-time setup
1. **Allow the public list:** in Cloudinary, go to **Settings → Security → Restricted media types** and untick **Resource list**. The editor uses this to list assets tagged `dnd-asset`, without needing your API key.
2. **Set the environment variables** (in `.env` locally, or in your Vercel project settings):

   | Variable | Where it is used |
   | --- | --- |
   | `VITE_CLOUDINARY_CLOUD_NAME` | browser (public) |
   | `CLOUDINARY_CLOUD_NAME` | server |
   | `CLOUDINARY_API_KEY` | server |
   | `CLOUDINARY_API_SECRET` | server only, never sent to the browser |
   | `ADMIN_PASSWORD` | server, the password for `/#/admin` |

### How it works
- The browser asks `/api/sign-upload` for a signature, which is only given after the admin password checks out. The browser then uploads the file directly to Cloudinary.
- Files are stored in the `dnd-map-assets/` folder with the tag `dnd-asset`. The name, category and default size are kept in Cloudinary's context metadata.
- `/api/delete-asset` deletes an asset; again, only with the admin password.
- Uploads are best as PNG/SVG/WebP with a transparent background. Images are served as PNG so they print sharply.
- Cloudinary's CDN caches the public list, so a new upload can take a minute to appear for other users.

## Deploy (free) on Vercel
1. Push this folder to a GitHub repository and import it in Vercel. The Vite framework is detected automatically.
2. Add the environment variables above in **Project → Settings → Environment Variables**.
3. Deploy. The `api/*.ts` files become serverless functions; the files in `api/` that start with `_` are shared code, not routes.

## Printing tips
- In the print dialog choose **100% / Actual size**, not "Fit to page", so a square stays exactly 1 inch.
- For multi-page battle maps, trim along the crop marks and tape the pages together by their labels (A1, A2, B1…). Borderless pages need no trimming: line the sheets up edge to edge.

## Project layout
```
api/                 Vercel functions + shared signing logic (_lib.ts)
src/model/           map types, geometry/snapping, store (undo/redo), save/load
src/render/          canvas renderer: walls, hatching, terrain textures, symbols
src/export/          paper sizes and page tiling, PDF and PNG export
src/assets/          Cloudinary listing and image cache
src/components/      React UI (canvas, toolbar, element panel, export dialog, admin)
tests/               Vitest unit tests
```
