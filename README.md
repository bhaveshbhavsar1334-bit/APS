# APS Techno Services — Website

**Live URL:** [www.apstechnoservices.com](https://www.apstechnoservices.com)  
**Stack:** Pure HTML5, CSS3, Vanilla JavaScript — no frameworks, no build step.

---

## How to Run Locally

No dependencies (`npm install` is not required — built with Node.js >= 18).

### Option 1: One-Click Launch (Windows)
Double-click **`Start-APS-Website.bat`** in this folder. It starts the local server and opens **http://localhost:8080** automatically in your browser.

### Option 2: Command Line
```bash
npm start
# or: npm run dev
# or: npm run open   (starts server and opens browser)
```
Then open **http://localhost:8080** in your browser.

> **Environment setup:** Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to enable live Gemini AI replies for **APS Buddy** (the local APS knowledge fallback still works even if offline).

### Run Tests
```bash
npm test
```

---

## File Structure

```
APS Web/
├── frontend/
│   ├── index.html              ← Single-page app (all sections/pages)
│   ├── css/
│   │   └── style.css           ← Complete stylesheet & design system
│   ├── js/
│   │   └── main.js             ← Routing, product data, form, animations
│   ├── assets/
│   │   └── images/             ← All product images extracted from catalog
│   ├── robots.txt              ← Search engine crawler rules
│   ├── sitemap.xml             ← SEO sitemap
│   └── vercel.json             ← Frontend deployment config
├── vercel.json                 ← Root deployment config (points to frontend)
└── README.md                   ← Project documentation
```

---

## Sitemap & Content Mapping

| Page / Section        | Source (catalog pages) | Key Content |
|-----------------------|------------------------|-------------|
| Home                  | p.1–2, 9, 10, 11       | Hero, solution categories, stats, process, partners |
| About                 | p.4–5, 8, 10           | Journey, vision/mission/values, leadership, geography |
| Products & Solutions  | p.12–26                | All 7 products with filter & search |
| Product Detail        | p.13–26 (per product)  | Dynamic — loaded by JS from `products` object in main.js |
| Engineering Services  | p.7, 27–28             | 5 service cards, why-it-matters, EHV scope |
| Projects & Experience | p.9, 11, 29            | Numbers, track record, partner logos |
| Contact & Enquiry     | p.30                   | Contact details, mailto-based enquiry form |

---

## Where to Update Content

### Company information (address, phone, email)
Search for `info.apstech@gmail.com` or `+91 90 21 535 777` in `index.html` — there are 3–4 occurrences to update.

### Product specifications
Open `js/main.js` and find the `const products = { ... }` object. Each product key contains:
- `description` — intro paragraph
- `benefits` — 4 benefit cards
- `specs` — accordion spec tables (array of `{heading, rows}`)
- `applications` — list of use cases

### Adding a new product
1. Add a new key to the `products` object in `main.js`
2. Add a `<article class="product-card">` card in the `#page-products` section of `index.html`
3. Add the product to the navigation dropdown and mobile menu

### Page text / headings
All page text is in `index.html`. Use Find & Replace in your editor.

### Adding images
Drop new images into `assets/images/` and reference them with `src="assets/images/yourfile.ext"`.

---

## Connecting the Enquiry Form to a Backend

Currently the form uses a `mailto:` link (opens the user's email client). To connect to a real backend:

1. **Formspree (recommended for static sites):** Replace the form `action` attribute:
   ```html
   <form id="enquiry-form" action="https://formspree.io/f/YOUR_FORM_ID" method="POST">
   ```
   And in `main.js`, replace the `submit` handler's `window.location.href = mailto...` block with a `fetch` POST.

2. **EmailJS:** Add their SDK and replace the submit handler.

3. **Backend API:** POST `FormData` to your endpoint in the submit handler.

---

## Data Accuracy Notes (from catalog audit)

| Issue | Resolution |
|-------|-----------|
| ₹43 Cr vs ₹20+ Cr orders | Used as **different measures**: ₹43 Cr = cumulative all product lines since 2013; ₹20+ Cr = MSETCL-specific orders (separate figure). Both noted on Projects page. |
| "92+ substations" vs "more than 90" | Used the precise **92+** figure throughout. |
| Page 18 heading says "Portcharge 15A" | Content belongs to **Portcharge Hybrid 20K Pro**. Corrected in all product pages. Data flag shown on detail page. |
| Page 20 heading says "Portcharge 15A" | Content belongs to **SMC Trench Covers**. Corrected. |
| Page 22 heading says "Portcharge 15A" | Content belongs to **INSU COAT**. Corrected. |
| Page 24 heading says "Portcharge 15A" | Content belongs to **Earthing Solutions**. Corrected. |

---

## Browser Support

Tested layout in:
- Chrome / Edge (latest)
- Firefox (latest)  
- Mobile Safari / iOS Chrome

Uses CSS custom properties (variables), Grid, Flexbox, IntersectionObserver, and `FormData` — all supported in all modern browsers (2019+).

---

## Customisation — Design Tokens

All colours, fonts and spacing are defined as CSS variables in `css/style.css`:

```css
:root {
  --yellow: #F5C518;       /* Primary brand colour */
  --black: #0D0D0D;        /* Headings / dark backgrounds */
  --font-display: 'Barlow Condensed'; /* Headlines */
  --font-body: 'Inter';   /* Body text */
  /* ... */
}
```

Change these values to rebrand the entire site instantly.

---

*Built from the APS Techno Services Product & Solutions Catalog 2026.*
