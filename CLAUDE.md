# Kranbery website

Marketing site for Kranbery, Shervin Samari's small business marketing agency (Silver Lake, Los Angeles). Plain static HTML, no framework, no build step. Netlify deploys every push to `main` to https://kranbery.netlify.app.

## How the code is laid out

- One file per page. Addresses follow the menu: `services/`, `industries/` and `results/` hold the pages under each menu item, and the rest sit at the root. `_redirects` sends old addresses to the new ones. Files: `index.html`, `services/seo-geo.html`, `services/local-seo.html`, `services/websites.html`, `services/brand-strategy.html`, `industries/healthcare.html`, `industries/architects.html`, `industries/law-firms.html`, `services.html`, `results/jeiran-lashai.html`, `about.html`, `faq.html`, `book.html`. `v1/` holds older drafts that the nav doesn't link to.
- Each page is self-contained: its CSS is in a `<style>` block in `<head>`, and most styling is inline `style=""`. Header, contact bar, nav and footer are copied into every page. A change to any of them has to be made on every page (`grep` for the old text to find each copy).
- Links use clean URLs (`/about`, `/services/seo-geo`), never `about.html`. Netlify serves both.
- `book.html` posts to a Netlify Form named `book-call`, and `search-report.html` to one named `search-report`.
- `onboarding.html` is the private client setup page (no nav link, not indexed). It is the one page with a server part: `netlify/functions/onboarding.mjs`, tested by `npm test`. Kranbery HQ holds the key and the email address clients add. Never put either in this public repo.
- `assets/` holds `kranbery-logo-white.svg`, `kranbery-icon.svg` (favicon) and `kranbery-how-it-works.mp4` (69 s explainer, embedded on the homepage).
- Interactivity: FAQs use native `<details>`. `v1/index.html` (results tabs) has a small inline script at the end of `<body>`.
- Fonts: Outfit (headings, weight 300 with a `<b>` phrase in 700/800) and Inter (body), from Google Fonts.

## Preview and ship

- Preview: `npx serve .` then open http://localhost:3000 (it handles clean URLs). Check desktop (1440 px) and mobile (390 px).
- Domain: pages name https://kranbery.com as their address. Connect it in Netlify before merging this change.
- Ship: commit to `main` and push. Netlify deploys in under a minute. For bigger changes, push a branch and use the Netlify deploy preview.

## Locked visual style: "Pin Drop, light"

The homepage (`index.html`) is the reference. Shervin approved this style on Dec 18, 2026. Carry it to the other pages when asked, without reinventing it.

- Colors: red `#cc2849` (primary, buttons), maroon `#8c112e`, ink `#1D1A1B`, body text `#4A4245`, light band `#F7F5F5`, gray band `#EEEDED`, borders `#E9E4E5`, blush `#FBDDE4`, butter `#FFC94A`. Card radius 16 px, button radius 8 px.
- Hero: light `#F7F5F5` background with a dot grid on a 3D perspective ground plane (rotated about 32°, rolling hills, dots only, no contour lines), a big red pin with a butter "#1" badge and flattened rings, small background pins in `#E3DBDD`, and a blush wave at the bottom right. Left-aligned headline, max width 762 px.
- Case-study chart: a flat ribbon line with sharp corners at each month's value (no smoothing, shadow or highlight). Gray `#B9AEB1` before July 2026 and red `#cc2849` from July, with an arrowhead on the last month. A gray vertical line at July is labelled "Kranbery starts". Rounded monthly bars sit behind the line: `#E6DEE0` before July, `#F5C6D1` after.
- "What we do" band: red `#cc2849` background with a white heading. White cards with solid maroon `#8c112e` headers holding simple white line drawings (Google profile, website page, page with call button). Stars are red.
- Section labels: outlined red pill with a small turn-arrow icon.

## Positioning and copy

- Positioning: "Small Business Marketing Powered by AI." Kranbery is "a small business marketing agency for owner-operated companies." Some older pages still say "owner-run practices in healthcare, architecture and law". Ask Shervin before changing those.
- Proof: Jeiran Lashai Acupuncture (Silver Lake) went from about 2 new patients from search (Jan to Jun 2026) to 12 (Jul to Nov 2026), from her booking records. Don't inflate it.
- Contact: Los Angeles, CA · 818-555-1212 · contact@kranbery.com. The phone number may still be a placeholder, so confirm it with Shervin. So far only the homepage has these details. The other pages still show `[Phone]` and `[Email]`.
- Writing rules (Shervin's): plain, direct sentences. Avoid "X, not Y" antithesis, "rather than"/"instead of", triplets for rhythm, em-dash asides, setup-and-payoff fragments, stacked hedges, and filler like "the reality is" or "worth noting". Say the thing, then stop.

## Placeholders still open

Jeiran and Clesson quotes, founder photo and bio, Clesson Law / SYM Oculofacial / Tag Front results, contract terms on `/faq`. `privacy.html` is a draft Shervin has not approved yet. The blanks for these were removed from the pages on Dec 30, 2026, so add the sections back when the content arrives.

## Origin

These pages were exported from the "Kranbery Website (rough)" design canvas on Dec 18, 2026. The repo is now the source of truth, and the canvas is out of date.

## Search metadata

Titles, descriptions, canonical tags, schema, `sitemap.xml` and `robots.txt` come from `../tools/seo-meta.py` (outside this repo). Edit that script and use it again; do not edit the `<!-- seo -->` block by hand. A new page needs an entry there. To change the domain, change `SITE` in it.
