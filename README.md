# Kranbery website

Plain HTML and CSS, no build step. Each page is one `.html` file, in folders that follow the menu. Netlify deploys every push to `main`.

## Pages

| URL | File |
|---|---|
| `/` | `index.html` (homepage, Pin Drop style) |
| `/services` | `services.html` |
| `/services/seo-geo` | `services/seo-geo.html` |
| `/services/local-seo` | `services/local-seo.html` |
| `/services/websites` | `services/websites.html` |
| `/services/brand-strategy` | `services/brand-strategy.html` |
| `/industries/healthcare` | `industries/healthcare.html` |
| `/industries/architects` | `industries/architects.html` |
| `/industries/law-firms` | `industries/law-firms.html` |
| `/results/jeiran-lashai` | `results/jeiran-lashai.html` |
| `/about`, `/faq`, `/book` | `about.html`, `faq.html`, `book.html` |
| `/v1/...` | earlier drafts of the home, SEO and healthcare pages, not linked from the nav |

Links use clean URLs (`/about`, not `about.html`). Netlify serves them, and so does the local preview below.

## Preview locally

```
npx serve .
```

Then open http://localhost:3000.

## Assets

`assets/` holds the white logo, the square icon (also the favicon) and the 69-second explainer video.

## Still placeholder

- Phone and email in the contact bar and footer on every page except the homepage
- Jeiran and Clesson quotes, founder photo, other client results
- The booking form on `/book` is a mockup: it does not send anything yet
