# Glazing Panel Calculator

A small open-source takeoff tool for **window-wall and curtain-wall breakdown detailers**. Enter panel marks, daylight-opening (or frame) sizes, quantities, and glass types, then read glass cut size, area, perimeter, and estimated weight.

Built as a static site: open `index.html` in a browser, or host the repo on GitHub Pages. No backend and no account.

Maintained by Keshav Puri, a Breakdown Detailer in the window-wall / curtain-wall industry in Toronto, Canada. The tool is meant to make detailing and material takeoffs faster: glass cut sizes, areas, weights, and material summaries by glass type, with CSV export.

## Features

- Panel / lite rows: mark, width, height, quantity, and glass type (IGU, spandrel, monolithic, or a custom type)
- Units toggle for inches and millimetres, with sizes converted when you switch
- Optional glass bite / deduction per side, so glass cut size is opening minus bite on both edges
- Per-row and job totals: glass size, area each and total (sq ft and m²), perimeter, lite count, and estimated weight
- Configurable glass weight in lb/ft² (default 6.5, a typical 1" IGU estimate)
- Purchasing summary grouped by glass type
- CSV export of the takeoff and summary
- Save and load a snapshot in the browser with `localStorage` (the current takeoff also autosaves)

Weight is a planning estimate from glass area only. Confirm bite, thickness, and unit weight against the project specification and glass supplier before ordering.

## How to run

No install is required.

1. Clone or download this repository.
2. Open `index.html` in a modern browser.

Or serve the folder locally:

```bash
python3 -m http.server 8080
```

Then visit [http://localhost:8080](http://localhost:8080).

### GitHub Pages

This repo includes a Pages workflow (`.github/workflows/pages.yml`). After the site is merged to `main`:

1. In the GitHub repository, open **Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Push to `main`, or run the **Deploy GitHub Pages** workflow.

The published site is the static files in the repository root.

## How to test

Calculation logic lives in `js/calc.js` and is covered by Node's built-in test runner. Node.js 18 or newer is enough; no npm packages are required.

```bash
npm test
```

The same command runs in GitHub Actions on pull requests and pushes to `main`.

## Project layout

```
index.html              App shell
css/styles.css          Layout and visual design
js/calc.js              Unit conversion, takeoff math, CSV
js/app.js               Form, totals, localStorage, export
tests/calc.test.js      Unit tests for calculation logic
.github/workflows/      Tests and GitHub Pages deploy
```

## About the author

Keshav Puri is a Civil Engineer (B.Tech) with a post-graduate certificate in Construction Project Management. Day to day, that means turning architectural and shop drawings into fabrication-ready breakdowns.

Tools used alongside this project include AutoCAD, Autodesk Inventor, Bluebeam Revu, Microsoft Excel, JavaScript, HTML/CSS, and Git.

## License

MIT. See [LICENSE](LICENSE).
