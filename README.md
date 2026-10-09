# APS Techno Services — Website

**Live URL:** [www.apstechnoservices.com](https://www.apstechnoservices.com)  
**Stack:** Pure HTML5, CSS3, Vanilla JavaScript — no frameworks, no build step.

---

## How to Run Locally

Simply open `index.html` in any modern web browser:

```
double-click  →  index.html
```

Or serve with Python for local dev:

```bash
# Python 3
python -m http.server 8080
# then open http://localhost:8080
```

No npm, no build process, no dependencies to install.

---

## File Structure

```
APS Web/
├── index.html              ← Single-page app (all sections/pages)
├── css/
│   └── style.css           ← Complete stylesheet & design system
├── js/
│   └── main.js             ← Routing, product data, form, animations
├── assets/
│   └── images/             ← All product images extracted from catalog
│       ├── page1_img1.png      ← APS logo (coloured triangle)
│       ├── page2_img2.jpeg     ← Hero background (power lines at sunset)
│       ├── page8_img1.jpeg     ← Jyoti Electronics logo
│       ├── page8_img2.jpeg     ← Powertrac logo
│       ├── page8_img3.jpeg     ← Vision Power Analytics logo
│       ├── page8_img5.png      ← Mr. Paresh Shah portrait
│       ├── page12_img1.png     ← Portcharge 15A photo
│       ├── page13_img1.png     ← Portcharge 15A technical drawing
│       ├── page15_img2.png     ← Portcharge Pro-50 photo
│       ├── page17_img2.png     ← Portcharge Hybrid 20K Pro photo
│       ├── page19_img1.png     ← SMC Trench Covers
│       ├── page21_img1.png     ← INSU COAT / substation image
│       ├── page23_img1.png     ← Copper bonded earthing rods + SRIP
│       ├── page25_img1.png     ← Pipe-in-Cage (PiC) earthing
│       └── page27_img1.png     ← Engineering services diagram
└── README.md               ← This file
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
