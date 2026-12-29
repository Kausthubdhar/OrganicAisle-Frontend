# Organica AIsle customer website

The public website: a 3D walk down a market aisle, the shop, product pages, basket, checkout and order tracking, in English and Telugu.

## Run it

```powershell
corepack pnpm install
corepack pnpm dev
```

Open http://localhost:3003. (The owner dashboard uses 3001 and the vendor portal 3002.)

Start the backend as described in the [main README](../README.md) to order. Without it the site still opens: the shop shows the bundled sample catalogue with a notice, and checkout cannot place orders. If the API is not at `http://127.0.0.1:4000`, copy `.env.example` to `.env.local` and change `ORGANICA_API_BASE_URL`.

## How it fits together

- `src/components/home/aisle-scene.ts` is the three.js scene: the shelves, the basket and its physics, and the front door the walk ends at. `produce.ts` models each vegetable in code, so there are no 3D files to load. `AisleStage.tsx` connects it to scrolling, the tray and the real basket.
- The scene lowers its own resolution on devices that can't keep up, and draws nothing while nothing moves.
- `src/lib/fly.ts` tosses a product's photo into the basket from any page. This is for computers and tablets; phones stay still.
- Phones (760px and narrower, or turned sideways) get their own quiet design and never download the 3D code. `PhoneHome.tsx` is their home page and `TabBar.tsx` the bar under the thumb. `src/lib/aisles.ts` gives each category its colour and its picture in `public/aisles/`; add a line there when you add a category.
- `public/brand` holds the logo files. The `name-*.svg` files are the same logo cut into letters, watermelon and carrot so the pieces can move. Colours and sizes are at the top of `src/app/globals.css`.
- `src/app/api/organica/[...path]` relays an allow-list of customer endpoints to the backend. The session token is kept in an http-only cookie and never reaches page scripts.
- `src/lib/shop.tsx` holds the catalogue, basket, delivery area and signed-in customer.
- `src/lib/telugu-app.ts` is copied from the mobile app; `src/lib/telugu-web.ts` is website-only wording that still needs a native speaker's review.
- `corepack pnpm sync:catalogue` rebuilds the sample catalogue and web-sized photos from the backend's demo seed. Run it after changing product photos. New photos do not appear on the website until you do.

Visitors who ask their device for reduced motion get a still version of the opening scene.

## Check it

```powershell
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm build
```

## Branches

New work goes on `development`. Merge it into `testing` to try it out, and merge `testing` into `main` once everything passes.
