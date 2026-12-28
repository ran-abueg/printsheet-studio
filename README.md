# 3RS Photo Studio

A responsive, client-side photo editor and exact-size print-sheet builder for 3RS Emboss Printing Shop. Built with Next.js App Router, TypeScript, Tailwind CSS, IMG.LY background removal, and pdf-lib.

## Run

```sh
npm install --legacy-peer-deps
npm run dev
```

Open http://localhost:3000. `npm run build` creates a production build; `npm start` serves it. `npm test` runs the physical-dimension and packing tests. `npm run typecheck` checks TypeScript.

## Shop configuration

Edit `src/lib/photo-studio/packages.ts` for all PHP (Philippine peso) prices, counts, photo dimensions, and paper dimensions. Dimensions are millimeters. Passport defaults to 35 × 45 mm, wallet to 2.5 × 3.5 inches. Package 3 is editable in this same file. Prices are informational; this application does not take payments.

The packer uses a 3 mm safe margin and either 2 mm gutters (standard) or 0 mm gutters (**Tight layout**), supports 90-degree rotation, and adds pages rather than shrinking photos. Tight mode places neighboring photos edge-to-edge for shared cuts; mixed sizes can still leave unused paper. Crop marks never cross neighboring photos, and the preview uses the same marks as the PDF. A print that cannot fit on a blank sheet shows a clear error. A full-size 4R print requires larger paper because 4R paper has no space for the safe margin. A4 accommodates all configured photo sizes. Use Actual Size / 100% in the printer dialog, with the same paper selected in the app.

Photos are embedded at 300 pixels per inch equivalent with exact PDF-point dimensions. Each size uses a centered crop of the edited portrait; square and passport crops can differ. Drag or use position sliders to adjust framing. The live sheet is rendered from the same packing data as the generated PDF; View PDF opens the actual generated document. PNG/JPG export uses the largest photo size in the selected package, not the complete sheet. A 300 DPI export cannot restore detail missing from a low-resolution source.

## Editing and privacy

JPG, PNG, and WEBP uploads are limited to 20 MB / 40 megapixels. The editor normalizes the portrait to a 900 × 1100 canvas for responsive brush performance. Mask undo/redo retains up to 15 snapshots. Background colors show through removed/erased areas. Remove the background before choosing a replacement color on an opaque original.

Background removal runs locally using `@imgly/background-removal`; its model/WASM assets download from the provider CDN on the first run. This requires network access, and model processing may be slow on mobile. It does not upload the user's photo in the default configuration. IMG.LY's package is AGPL-3.0; review its licensing requirements before deploying a proprietary commercial service, or use a suitably licensed server adapter.

The attire picker now includes three photographic styles: a classic black suit and tie from `aawhan0/pic2id`, plus a navy-tie suit and gold-tie three-piece suit from `aliasadullahshah/photo-studio-by-asad`. The first repository supplies an MIT license; the second identifies the two real-photo assets as derivatives of Pexels photographs and supplies photographer credits. Source details, license, and upstream attribution are retained in `public/attire/photographic/`. The illustrated choices have been removed from the picker. **Add attire PNGs** imports multiple garments into a searchable library stored in this browser's IndexedDB without uploading them to a server. Each PNG must be under 10 MB and 16 megapixels. Transparent padding is trimmed in memory and garment proportions are preserved. Import the shop's photographic PNGs to expand the collection; commercial packs mentioned earlier are not bundled.

**Delete attire** in the editor toolbar, or **Remove selected attire** in the Attire tab, removes only the active overlay. The original photo and other edits remain. Select Photo or Attire in the on-canvas toolbar to drag that layer, resize proportionally with corner handles, and rotate with the circular handle. Hold Shift while rotating to snap to 15-degree increments. The toolbar flips the selection horizontally or vertically. Handles also support arrow keys. Brush mode hides handles and accounts for photo rotation and flipping. Selection controls never appear in exports. Sliders remain available as an alternative. There is no automatic face alignment. The sample portrait is from Unsplash (photo-1500648767791-00dcc994a43e).

Optional external adapters are documented in `.env.example`. The background adapter receives multipart `image`. They return an image blob and a non-2xx response on failure. Keep API secrets in your server adapter, not public environment variables. When enabling an adapter, update the app's privacy copy for your service and obtain any necessary user consent. No server endpoint or paid AI service is required out of the box.

## Modules

- `packages.ts`: single source of truth for prices, piece counts, and dimensions.
- `layout-packer.ts`: unit conversions, physical-size packing, rotation, pagination.
- `pdf-export.ts`: per-size raster crops, image embedding, crop marks, downloads.
- `background-editor.ts`: validation, local/API removal adapter, mask brushes.
- `attire-templates.ts`: template metadata and transforms.

The app does not certify passport or government ID compliance; check the issuing authority's requirements for background, framing, and permitted edits.

## Verification and dependency notes

The project includes unit tests and browser smoke scripts in `scripts/`. Set `CHROME_PATH` to a Chromium executable, or install Playwright's browser (`npx playwright install chromium`), then run `node scripts/smoke-test.mjs`. `node scripts/editor-controls-test.mjs` verifies mouse transforms, attire deletion, persistent imports, and tight PDF export. `node scripts/background-test.mjs` exercises the real model download and segmentation. Screenshots and test PDFs are written to the ignored `test-results/` directory.

The installation currently reports an upstream Zod collection-validation denial-of-service advisory through IMG.LY ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)). IMG.LY 1.7 requires Zod 3; npm's proposed automatic fix downgrades IMG.LY across breaking versions. The app supplies a fixed local configuration, and does not accept arbitrary user-provided validation schemas. Reassess this dependency before production deployment rather than forcing an incompatible Zod major version.



### Women?s attire

Three built-in transparent PNG templates are included in `public/attire/women`: black blazer with white blouse, navy blazer with ivory blouse, and white collared blouse. They are photorealistic generated assets, not photographs sourced from GitHub. They use the existing local drag/resize/rotate/flip controls and PDF rendering, with no runtime AI service, account, or generation charge. The AI wardrobe UI and server endpoint have been removed.
