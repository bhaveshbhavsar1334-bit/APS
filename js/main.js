/**
 * APS Techno Services — Main JavaScript
 * Pure vanilla JS, no dependencies.
 */

'use strict';

/* ===================================================
   1. NAVIGATION
   =================================================== */
const nav = document.getElementById('site-nav');
const navToggle = document.getElementById('nav-toggle');
const mobileNav = document.getElementById('mobile-nav');
const navLinks = document.querySelectorAll('[data-nav-link]');
const mobileNavLinks = document.querySelectorAll('[data-mobile-nav-link]');

// Scroll-based nav style
function handleNavScroll() {
  if (window.scrollY > 60) {
    nav.classList.add('scrolled');
  } else {
    nav.classList.remove('scrolled');
  }
}
window.addEventListener('scroll', handleNavScroll, { passive: true });

// Mobile nav toggle
if (navToggle && mobileNav) {
  navToggle.addEventListener('click', () => {
    const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!isOpen));
    mobileNav.classList.toggle('open', !isOpen);
    document.body.style.overflow = !isOpen ? 'hidden' : '';
  });
}

// Close mobile nav on link click
[...mobileNavLinks].forEach(link => {
  link.addEventListener('click', () => {
    navToggle.setAttribute('aria-expanded', 'false');
    mobileNav.classList.remove('open');
    document.body.style.overflow = '';
  });
});

/* ===================================================
   2. SINGLE-PAGE ROUTING
   Navigate between sections without page reload.
   =================================================== */
let currentPage = 'home';
let currentProduct = null;

function navigate(page, extra) {
  // Hide all sections
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));

  // Show target section
  const target = document.getElementById('page-' + page);
  if (target) {
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  currentPage = page;

  // Update active nav links
  document.querySelectorAll('[data-nav-link]').forEach(l => {
    l.classList.toggle('active', l.dataset.navLink === page);
  });

  // Handle product detail
  if (page === 'product-detail' && extra) {
    loadProductDetail(extra);
    currentProduct = extra;
  }

  // Trigger reveal animations
  setTimeout(initReveal, 100);
}

// Attach navigation listeners
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav-link]');
  if (navBtn) {
    e.preventDefault();
    navigate(navBtn.dataset.navLink);
    return;
  }

  const mobileNavBtn = e.target.closest('[data-mobile-nav-link]');
  if (mobileNavBtn) {
    e.preventDefault();
    navigate(mobileNavBtn.dataset.mobileNavLink);
    return;
  }

  const productBtn = e.target.closest('[data-product]');
  if (productBtn) {
    navigate('product-detail', productBtn.dataset.product);
    return;
  }
});

/* ===================================================
   3. PRODUCT FILTER & SEARCH
   =================================================== */
const productSearch = document.getElementById('product-search');
const filterBtns = document.querySelectorAll('[data-filter]');

let activeFilter = 'all';
let searchQuery = '';

function filterProducts() {
  const cards = document.querySelectorAll('.product-card[data-category]');
  let visibleCount = 0;

  cards.forEach(card => {
    const matchFilter = activeFilter === 'all' || card.dataset.category === activeFilter;
    const cardText = card.textContent.toLowerCase();
    const matchSearch = searchQuery === '' || cardText.includes(searchQuery.toLowerCase());

    const show = matchFilter && matchSearch;
    card.style.display = show ? '' : 'none';
    if (show) visibleCount++;
  });

  const noResults = document.getElementById('no-results');
  if (noResults) noResults.style.display = visibleCount === 0 ? 'block' : 'none';
}

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    filterProducts();
  });
});

if (productSearch) {
  productSearch.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    filterProducts();
  });
}

/* ===================================================
   4. SPECIFICATION ACCORDIONS
   =================================================== */
function initAccordions() {
  document.querySelectorAll('.spec-section-header').forEach(header => {
    // Set initial state
    const body = header.nextElementSibling;
    if (!body) return;

    const isOpen = header.getAttribute('aria-expanded') !== 'false';
    body.style.maxHeight = isOpen ? body.scrollHeight + 'px' : '0';
    header.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    header.addEventListener('click', () => {
      const expanded = header.getAttribute('aria-expanded') === 'true';
      header.setAttribute('aria-expanded', !expanded ? 'true' : 'false');
      body.style.maxHeight = !expanded ? body.scrollHeight + 'px' : '0';
    });
  });
}

/* ===================================================
   5. PRODUCT DETAIL VIEW
   =================================================== */
const products = {
  'portcharge-15a': {
    id: 'portcharge-15a',
    category: 'DC Battery Chargers',
    name: 'Portcharge 15A',
    subtitle: '600W SMPS Portable Battery Charger',
    description: 'The Portcharge 15A is a 600W SMPS battery charger delivering a fully adjustable 0–40V DC output at up to 15A. Operating from a standard 230VAC supply with ≥90% efficiency and less than 1% output ripple, it combines precision charging with rugged, IP54-rated portability — built for distribution substations, workshops, fleet depots, and field service alike.',
    img: 'assets/images/page13_img2.png',
    imgAlt: 'Portcharge 15A — 600W SMPS portable DC battery charger',
    benefits: [
      { icon: '⚡', title: 'Precision Power Delivery', text: 'Adjustable 0–40V DC output at 15A with <1% ripple. High-efficiency SMPS design (≥90%) with 0.87 power factor and ≤5% current THD ensures clean, stable charging.' },
      { icon: '🏗️', title: 'Built for Any Environment', text: 'IP54-rated dust and splash protection with silent, fan-free natural cooling. Operates from −10°C to +55°C and at altitudes up to 2,500m — no derating, no maintenance.' },
      { icon: '🛡️', title: 'Seven-Layer Protection', text: 'Over-voltage, under-voltage, over-current, short-circuit, over-temperature, and surge protection, plus a dedicated emergency shutdown button for instant cutoff.' },
      { icon: '📱', title: 'Simple to Use, Easy to Move', text: 'Digital display for real-time voltage and current readout, 5-metre output cable, and a compact 200×150×300mm standalone body that sets up anywhere in seconds.' }
    ],
    specs: [
      {
        heading: 'Input Power', rows: [
          ['Supply', '230VAC ±10%, 50Hz, single phase'],
          ['Input current', '2.5A'],
          ['Rated power', '600W'],
          ['Power factor', '0.87'],
          ['Current THD', '≤5%'],
          ['Efficiency', '≥90%'],
          ['Incomer', '2P, 6A MCB'],
          ['Input cable', '2C × 1.5 sq mm Cu with earth'],
        ]
      },
      {
        heading: 'Output Power', rows: [
          ['Output voltage', '0–40V DC (adjustable)'],
          ['Output current', '15A'],
          ['Nominal power', '600W'],
          ['Output ripple', '<1%'],
          ['Output cable length', '5 m'],
        ]
      },
      {
        heading: 'Protections', rows: [
          ['Over-voltage & under-voltage', 'Yes'],
          ['Over-current & short-circuit', 'Yes'],
          ['Over-temperature protection', 'Yes'],
          ['Surge protection', 'Yes'],
          ['Emergency shutdown', 'Dedicated button'],
        ]
      },
      {
        heading: 'Mechanical', rows: [
          ['Dimensions (L×H×W)', '200 × 150 × 300 mm'],
          ['Installation', 'Standalone'],
          ['Ingress protection', 'IP54 (dust & splash)'],
          ['Cooling', 'Natural convection, fan-free & silent'],
        ]
      },
      {
        heading: 'Environment', rows: [
          ['Operating temperature', '−10°C to +55°C'],
          ['Storage temperature', '−20°C to +75°C'],
          ['Humidity', '<95% RH non-condensing'],
          ['Altitude', 'Up to 2,500 m'],
        ]
      },
      {
        heading: 'User Interface', rows: [
          ['Display', 'Digital — real-time voltage & current readout'],
          ['Emergency stop', 'Dedicated button'],
          ['Operation', 'Standalone — no setup required'],
        ]
      },
      {
        heading: 'Compliance & Safety', rows: [
          ['Earth protection', 'Dedicated 0.5 sq mm Cu conductor'],
          ['Upstream protection', '6A MCB incomer'],
          ['Protection layers', 'Seven built-in'],
          ['Clean mains behaviour', '≤5% THD, 0.87 PF'],
        ]
      }
    ],
    applications: ['Distribution substations (up to 66kV)', 'Control panels & automation systems', 'RMU and feeder automation', 'Battery maintenance — field service', 'Workshop and fleet depot charging'],
  },

  'portcharge-pro-50': {
    id: 'portcharge-pro-50',
    category: 'DC Battery Chargers',
    name: 'Portcharge Pro-50',
    subtitle: 'Programmable Emergency Charger for EHV Substations',
    description: 'PortCharge Pro-50 is a portable, programmable emergency charger for EHV substations, delivering 48–300V DC at up to 50A. It supports 48V, 110V and 220V battery banks with wide 3-phase input, ≥90% efficiency and <1% ripple. Ideal for charger failure backup, planned maintenance and remote substation restoration. Already deployed across numerous MSETCL locations.',
    img: 'assets/images/page15_img2.png',
    imgAlt: 'Portcharge Pro-50 — trolley-mounted programmable DC battery charger for EHV substations',
    benefits: [
      { icon: '⚡', title: 'Programmable Precision', text: 'Programmable 48–300V DC, 0.5–50A output with <1% ripple, precise regulation, ≥90% efficiency and >0.95 power factor across a wide 3-phase input range.' },
      { icon: '🏗️', title: 'Rugged EHV-Ready', text: 'Rugged MS metal construction with IP42 protection. Operates from −40°C to +75°C, up to 2,000m altitude and 95% RH — ready for the harshest substation and remote-site conditions.' },
      { icon: '🛡️', title: 'Ten-Layer Protection', text: 'Surge, overload, short-circuit, over-temperature (>70°C), under-voltage, over-voltage, reverse polarity, current limiting, output over-voltage, and soft-start protection.' },
      { icon: '📱', title: '7-inch Touchscreen Control', text: 'Touchscreen for setting, monitoring and control, with preloaded emergency programs for 48V, 110V and 220V DC systems. Trolley-based 28kg design deploys at any substation in minutes.' }
    ],
    specs: [
      {
        heading: 'Input Power', rows: [
          ['Supply', '3-phase, 4-wire with neutral'],
          ['AC voltage range', '260V to 485V'],
          ['Maximum AC current', '<25A'],
          ['Frequency range', '45Hz to 65Hz'],
          ['Power factor', '>0.95 at rated voltage, full load'],
          ['Efficiency', '≥90% at full load'],
        ]
      },
      {
        heading: 'Output Power', rows: [
          ['Output voltage', '48–300V DC (programmable)'],
          ['Output current', '0.5A to 50A (programmable)'],
          ['Voltage stabilization', '±0.5%'],
          ['Current stabilization', '±1%'],
          ['Peak-to-peak ripple', '<1%'],
          ['Soft-start', 'Included'],
        ]
      },
      {
        heading: 'Protections', rows: [
          ['Over-voltage & under-voltage', 'Yes'],
          ['Overload, over-current limiting & short-circuit', 'Yes'],
          ['Over-temperature protection', '>70°C threshold'],
          ['Surge protection', 'Yes'],
          ['Reverse polarity protection', 'Yes'],
          ['Output over-voltage & soft-start', 'Yes'],
          ['Total protection layers', 'Ten'],
        ]
      },
      {
        heading: 'Mechanical', rows: [
          ['Body', 'MS metal construction'],
          ['Ingress protection', 'IP42'],
          ['Dimensions (L×H×W)', '600 × 410 × 280 mm'],
          ['Weight', '28 kg'],
          ['Portability', 'Trolley-based design'],
        ]
      },
      {
        heading: 'Environment', rows: [
          ['Operating temperature', '−40°C to +75°C'],
          ['Storage temperature', '−40°C to +75°C'],
          ['Humidity', '≤95% RH non-condensing'],
          ['Altitude', 'Up to 2,000 m without derating'],
        ]
      },
      {
        heading: 'User Interface', rows: [
          ['Display', '7-inch touchscreen'],
          ['Preloaded programs', '48V / 110V / 220V emergency programs'],
          ['Setpoints', 'Programmable voltage & current'],
          ['Environment rating', 'Designed for critical EHV substation environments'],
        ]
      }
    ],
    applications: ['EHV substation backup (48V, 110V, 220V DC)', 'Charger failure emergency replacement', 'Planned maintenance outage support', 'Remote substation restoration', 'MSETCL 132kV–765kV substation operations'],
  },

  'portcharge-hybrid-20k': {
    id: 'portcharge-hybrid-20k',
    category: 'DC Battery Chargers',
    name: 'Portcharge Hybrid 20K Pro',
    subtitle: '20kW Hybrid Charger — Substation Battery & EV',
    description: 'PortCharge Hybrid 20K Pro is a portable 20kW charger for transmission substations, delivering programmable 48–300V DC battery charging up to 50A with optional 300–750V EV charging via CCS protocol. With >95% efficiency, <1% ripple and an IP54-rated 28kg design, it combines emergency DC backup and EV charging in one field-ready unit.',
    img: 'assets/images/page17_img2.png',
    imgAlt: 'Portcharge Hybrid 20K Pro — 20kW hybrid DC battery charger with EV charging support',
    benefits: [
      { icon: '⚡', title: '20kW Constant Power', text: 'Programmable from 48V to 750V DC at 0.5–50A with <1% ripple, ±0.5% voltage and ±1% current stabilization. >95% efficiency with 0.99 power factor and <5% THD.' },
      { icon: '🔌', title: 'Hybrid by Design', text: 'One unit, two roles: 48–300V DC substation battery-bank charging as the primary application, plus 300–750V DC EV charging via CCS protocol with OCPP 1.6, ISO15118/DIN70121 support.' },
      { icon: '🛡️', title: 'Ten-Layer Safety', text: 'Over-voltage, under-voltage, over-current, short-circuit, leakage-current, over-temperature, reverse polarity, output over-voltage, current limiting, surge protection — plus emergency stop.' },
      { icon: '📱', title: 'Connected & Portable', text: '7-inch touchscreen with real-time monitoring and fault indication, LAN/WiFi/GSM connectivity, and a compact 28kg IP54 body with natural, fan-free cooling.' }
    ],
    specs: [
      {
        heading: 'Input Power', rows: [
          ['Supply', '3-phase 415V AC ±10%, 50Hz'],
          ['Rated power', '20kW'],
          ['Current rating', '30A'],
          ['Power factor', '0.99'],
          ['Current THD', '<5%'],
          ['Efficiency', '>95%'],
          ['Incomer', '3P, 63A MCCB'],
          ['Input cable', '3.5C × 16 sq mm Al XLPE + 1C + Earth'],
        ]
      },
      {
        heading: 'Output Power (DC)', rows: [
          ['DC voltage range', '48V to 750V DC'],
          ['Battery charging mode', '48–300V DC'],
          ['EV charging mode', '300–750V DC'],
          ['DC current range', '0.5A to 50A (programmable)'],
          ['Nominal power', '20kW constant power'],
          ['Ripple', '<1%'],
          ['Voltage stabilization', '±0.5%'],
          ['Current stabilization', '±1%'],
        ]
      },
      {
        heading: 'EV Charging & Connectivity', rows: [
          ['Charger to vehicle protocol', 'CCS'],
          ['Charger to CMS', 'OCPP 1.6'],
          ['Communication standard', 'ISO15118, DIN70121'],
          ['Authentication', 'RFID / mobile app'],
          ['External connectivity', 'LAN / WiFi / GSM'],
        ]
      },
      {
        heading: 'Protections', rows: [
          ['Over-voltage & under-voltage', 'Yes'],
          ['Over-current, current limiting & short-circuit', 'Yes'],
          ['Leakage-current protection', 'Yes'],
          ['Over-temperature protection', 'Yes'],
          ['Reverse polarity & output over-voltage', 'Yes'],
          ['Surge protection & emergency stop', 'Yes'],
          ['Total protection layers', 'Ten'],
        ]
      },
      {
        heading: 'Mechanical', rows: [
          ['Enclosure', 'MS metal, natural fan-free cooling'],
          ['Ingress protection', 'IP54'],
          ['Dimensions (L×H×W)', '600 × 410 × 280 mm'],
          ['Weight', 'Approx. 28 kg'],
          ['Portability', 'Portable design'],
          ['Noise', 'Low audible noise'],
        ]
      },
      {
        heading: 'Environment', rows: [
          ['Operating temperature', '−40°C to +75°C'],
          ['Storage temperature', '−20°C to +75°C'],
          ['Humidity', '≤95% RH non-condensing'],
          ['Altitude', 'Up to 2,000 m without derating'],
        ]
      },
      {
        heading: 'User Interface', rows: [
          ['Display', '7-inch touch panel LCD'],
          ['Readout', 'Real-time voltage, current, status & fault indication'],
          ['Emergency stop', 'Button provided'],
          ['Language', 'English'],
        ]
      }
    ],
    applications: ['EHV transmission substations (132kV–765kV)', 'Utility electric vehicle fast charging', 'Dual-purpose emergency + EV charging fleet', 'Remote substation battery backup'],
    note: '⚑ The catalog page header for this product (page 18) repeats the "Portcharge 15A" label — this is a catalog print error. The technical content and image belong to the Portcharge Hybrid 20K Pro. Specifications above are assigned accordingly.',
  },

  'smc-trench-covers': {
    id: 'smc-trench-covers',
    category: 'Substation Infrastructure',
    name: 'SMC Trench Covers',
    subtitle: 'Sheet Moulding Compound Cable Trench Covers',
    description: 'SMC Trench Covers, made from Sheet Moulding Compound (SMC) chequered plates, are a significant advancement over conventional steel, RCC and aluminium covers. Lightweight yet strong, fully anti-corrosive and self-extinguishing in fire, they deliver a 30-year life expectancy with virtually zero maintenance — ideal for cable trenches, drains, platforms and foot-over bridges, both indoors and outdoors. Backed by MSETCL supply orders.',
    img: 'assets/images/page19_img1.png',
    imgAlt: 'SMC chequered-plate cable trench covers for indoor and outdoor substation use',
    benefits: [
      { icon: '🏋️', title: 'Lightweight Yet Strong', text: 'Easy to handle and install without lifting equipment, while providing the structural strength needed for high-traffic areas. Robust wear-and-tear resistance ensures long service in demanding locations.' },
      { icon: '🔥', title: 'Fire Retardant & Theft-Proof', text: 'Self-extinguishing SMC adds safety in fire-prone environments. Zero scrap resale value eliminates the risk of theft and pilferage — unlike MS covers.' },
      { icon: '🌊', title: 'Corrosion & Chemical Proof', text: 'Completely unaffected by moisture, corrosion and chemical reactions — unlike MS covers that rust and RCC covers that degrade. Resistant to decay, ensuring a long lifespan in any environment.' },
      { icon: '♻️', title: 'Zero Maintenance, 30-Year Life', text: 'Virtually no upkeep required, in contrast to the frequent maintenance MS and RCC covers demand. An impressive 30-year life expectancy ensures long-term, cost-effective performance.' }
    ],
    specs: [
      {
        heading: 'Material & Construction', rows: [
          ['Material', 'Sheet Moulding Compound (SMC)'],
          ['Surface finish', 'Chequered plate, anti-skid'],
          ['Colour', 'Grey chequered finish'],
          ['Fire behaviour', 'Self-extinguishing, fire-retardant composition'],
        ]
      },
      {
        heading: 'Dimensions', rows: [
          ['Length range', '200 mm to 1,600 mm (multiple sizes available)'],
          ['Standard width', '330 mm'],
          ['Sheet thickness', '5 mm and 10 mm'],
          ['Base support angle', '35 mm × 35 mm'],
          ['Handling', 'Lightweight for single-person handling'],
          ['Interlock', 'All-side support with interlock sheet placement'],
        ]
      },
      {
        heading: 'Key Properties', rows: [
          ['Corrosion resistance', 'Anti-corrosive — unaffected by moisture & chemicals'],
          ['Mechanical durability', 'Wear & tear resistant for high-traffic areas'],
          ['Degradation resistance', 'Resistant to decay and degradation'],
          ['Fire rating', 'Fire retardant — self-extinguishing'],
          ['Life expectancy', '30 years'],
          ['Maintenance', 'Virtually maintenance-free'],
          ['Theft deterrence', 'No resale value — theft & pilferage deterrent'],
        ]
      },
      {
        heading: 'Advantages vs Conventional Covers', rows: [
          ['vs MS steel covers', 'No rust, no deformation in fire, no theft value'],
          ['vs RCC covers', 'No cracking, no chemical degradation'],
          ['vs Aluminium', 'No corrosion, lower cost, fire-safe'],
        ]
      }
    ],
    applications: ['Cable trench covers at substations', 'Indoor & outdoor utility trenches', 'Drain covers', 'Platforms and walkways', 'Foot-over bridges', 'MSETCL and utility EHV substations'],
  },

  'insu-coat': {
    id: 'insu-coat',
    category: 'Earthing & Electrical Safety',
    name: 'INSU COAT Insulation Coating',
    subtitle: 'High-Voltage Protective Insulation Coating — Up to 99kV',
    description: 'INSU COAT by APS Techno Services is a high-performance insulation coating engineered to safeguard and enhance electrical systems. With electric strength suitable for high voltages up to 99kV, compliant with IS 2584:1963, it withstands temperatures up to 250°C while resisting UV, transformer oils, punctures and harsh chemicals — protecting equipment, preventing theft and accidental contact, and cutting corona losses across power distribution networks.',
    img: 'assets/images/page21_img1.png',
    imgAlt: 'INSU COAT insulation coating applied to substation busbars and transformer connections',
    benefits: [
      { icon: '⚡', title: 'High Voltage Resilience', text: 'Electric strength suitable for high voltages up to 99kV, conforming to IS 2584:1963 standards. Helps prevent NDR trippings and maintains the reliability of power distribution networks.' },
      { icon: '🧪', title: 'Chemical & Puncture Resistance', text: 'Puncture-resistant and able to withstand corrosive substances — forming a durable protective layer against acids, alkalis and saline environments for extended equipment longevity.' },
      { icon: '🌡️', title: 'Extreme Environment Protection', text: 'Thermally stable up to 250°C and formulated for industrial settings. Resists UV radiation and transformer oils, making it ideal for outdoor equipment and long-term component protection.' },
      { icon: '🛡️', title: 'Safety & Loss Prevention', text: 'Fire retardant for safer electrical installations. Deters electricity theft, prevents accidental contact for wildlife and personnel, and minimizes corona effect-induced electrical losses.' }
    ],
    specs: [
      {
        heading: 'Electrical Performance', rows: [
          ['Electric strength', 'Suitable for high voltages up to 99kV'],
          ['Standard compliance', 'IS 2584:1963'],
          ['Corona effect', 'Reduces corona effect-induced losses'],
          ['NDR protection', 'Helps prevent NDR trippings'],
        ]
      },
      {
        heading: 'Thermal Resistance', rows: [
          ['Temperature withstand', 'Up to 250°C'],
          ['UV resistance', 'Yes — suitable for outdoor use'],
          ['Transformer oil resistance', 'Yes'],
          ['Saline/coastal environments', 'Durable — suitable for coastal use'],
        ]
      },
      {
        heading: 'Chemical & Mechanical Properties', rows: [
          ['Puncture resistance', 'Yes'],
          ['Acid & alkali resistance', 'Yes'],
          ['Fire behaviour', 'Fire retardant formulation'],
          ['Protective layer', 'Durable against corrosive substances'],
        ]
      },
      {
        heading: 'Safety Features', rows: [
          ['Accidental contact', 'Prevents accidental contact with live parts'],
          ['Wildlife & human protection', 'Protects against exposed conductors'],
          ['Fire safety', 'Enhances fire safety in electrical installations'],
          ['Theft deterrence', 'Deters electricity theft'],
        ]
      },
      {
        heading: 'Network Benefits', rows: [
          ['Power reliability', 'Improved power distribution reliability'],
          ['Electrical losses', 'Reduced via corona loss prevention'],
          ['Equipment life', 'Extended equipment longevity'],
          ['Fire-prone areas', 'Safer operation in fire-prone environments'],
        ]
      }
    ],
    applications: ['Busbars and insulators', 'Transformers and outdoor equipment', 'Exposed electrical parts in distribution networks', 'Industrial electrical installations', 'Wildlife-sensitive areas near live conductors'],
  },

  'earthing-copper-bonded': {
    id: 'earthing-copper-bonded',
    category: 'Earthing & Electrical Safety',
    name: 'Maintenance-Free Earthing Solutions',
    subtitle: 'Copper Bonded Rods + SRIP Compound (Powertrac Industries)',
    description: 'In collaboration with Powertrac Industries Ltd., APS presents a state-of-the-art maintenance-free earthing solution combining Copper Bonded Earthing Rods with SRIP Soil Resistivity Improvement Compound. Built on 99.9% pure molecularly bonded copper, compliant with UL 467 and IEC 62561-2, the integrated system delivers safety, efficiency and up to 30 years of service life. 1,196+ earth pits installed at MSETCL substations.',
    img: 'assets/images/page23_img1.png',
    imgAlt: 'Copper bonded earthing rods and SRIP compound for maintenance-free substation earthing',
    benefits: [
      { icon: '⚡', title: 'Superior Conductivity', text: 'Molecularly bonded 99.9% pure electrolytic copper ensures optimal conductivity, while the SRIP compound absorbs and retains moisture to reduce soil resistivity — enhancing overall earthing effectiveness.' },
      { icon: '✅', title: 'Certified & Compliant', text: 'Copper Bonded Earthing Rods are fully compliant with UL 467 and IEC 62561-2 international standards, ensuring dependable, tested performance in critical electrical installations.' },
      { icon: '🏗️', title: 'Built to Last', text: 'High tensile strength of over 600N/mm² with uniform copper plating for consistent performance. Non-corrosive construction delivers a lifespan of up to 30 years in most soil conditions.' },
      { icon: '♻️', title: 'Maintenance-Free', text: 'SRIP compound is environmentally neutral and eliminates traditional materials like salt and charcoal. The combined non-corrosive system ensures long-term stability with minimal maintenance.' }
    ],
    specs: [
      {
        heading: 'Copper Bonded Earthing Rods', rows: [
          ['Copper purity', '99.9% pure electrolytic copper'],
          ['Bonding method', 'Molecularly bonded'],
          ['Tensile strength', '>600 N/mm²'],
          ['Plating uniformity', 'Uniform plating for reliable performance'],
          ['Corrosion resistance', 'Non-corrosive'],
          ['Lifespan', 'Up to 30 years in most soil conditions'],
          ['Standards', 'UL 467 (grounding & bonding), IEC 62561-2 (lightning protection)'],
          ['Manufacturer', 'Powertrac Industries Ltd.'],
        ]
      },
      {
        heading: 'SRIP Soil Resistivity Improvement Compound', rows: [
          ['Function', 'Absorbs and retains moisture to reduce soil resistivity'],
          ['Corrosiveness', 'Non-corrosive — extends earthing component life'],
          ['Environmental impact', 'Eco-friendly and environmentally neutral'],
          ['Replaces', 'Traditional salt and charcoal methods'],
          ['Maintenance', 'Essentially maintenance-free'],
        ]
      },
      {
        heading: 'Combined System Benefits', rows: [
          ['Earthing efficiency', 'Enhanced via improved soil conductivity'],
          ['Earth resistance', 'Stable, low earth resistance over the long term'],
          ['System longevity', 'Extended reliability and service life'],
          ['Solution source', 'Integrated rod + compound from one partnership'],
          ['Periodic recharging', 'None required'],
          ['Corrosion replacement', 'None required'],
          ['Ownership cost', 'Lower than conventional earthing systems'],
        ]
      },
      {
        heading: 'Standards & Compliance', rows: [
          ['UL 467', 'Certified for grounding and bonding equipment'],
          ['IEC 62561-2', 'Compliant for lightning protection systems'],
          ['Fault tolerance', '55 kA rms/second'],
        ]
      }
    ],
    applications: ['Substations and power utilities (all voltage classes)', 'Industrial electrical installations', 'Commercial buildings and infrastructure projects', 'Telecom, solar and lightning protection systems'],
  },

  'pic-earthing': {
    id: 'pic-earthing',
    category: 'Earthing & Electrical Safety',
    name: 'Pipe-in-Cage (PiC) Earthing System',
    subtitle: 'Ready-to-Install, Factory-Filled Maintenance-Free Earthing',
    description: 'In collaboration with Powertrac Industries Ltd., the Pipe-in-Cage (PiC) Earthing System is a maintenance-free, eco-friendly, ready-to-install solution designed to GUVNL (GPRD) specifications. It uses a 3-metre hot-dip galvanized electrode inside a perforated GI cage, factory-filled with IEC 62561-7 compliant earth enhancement material for consistent quality and up to 15 years of operation without watering or recharging.',
    img: 'assets/images/page25_img1.png',
    imgAlt: 'Pipe-in-Cage PiC earthing system — ready-to-install maintenance-free earthing electrodes in three sizes',
    benefits: [
      { icon: '🏭', title: 'Ready Capsule Technology', text: 'Electrode, earth enhancement material and cage arrive as one pre-fabricated, ready-to-use unit. No on-site mixing, no material wastage, no scope for under-filling or improper installation — quality is assured from the factory.' },
      { icon: '♾️', title: 'Truly Maintenance-Free', text: 'Hygroscopic earth enhancement material absorbs and retains moisture — no water, salt or chemical recharging ever needed. Stable earth resistance (±10%) guaranteed for 5 years; 15-year expected life.' },
      { icon: '⚡', title: 'Built to Withstand Faults', text: '20kA (rms) short-time current withstand for 1 second. Cylindrical hot-dip galvanized electrode (150 microns) ensures uniform fault-current distribution, with 80-micron galvanized perforated cage per IS 4736.' },
      { icon: '🌿', title: 'Eco-Friendly & Safe', text: 'Non-toxic, non-reactive, non-corrosive compound that never pollutes soil or the water table. Insulated enameled coating (20kV/mm dielectric strength) at the top protects against step-potential hazards.' }
    ],
    specs: [
      {
        heading: 'Primary Electrode', rows: [
          ['Standard', 'IS 1161 GI pipe'],
          ['Galvanizing', '150-micron hot-dip galvanized'],
          ['Length', '3,000 mm'],
          ['OD × Wall thickness', '48 mm × 3.2 mm'],
          ['Weight', '≥10.6 kg'],
          ['Cross-section area', '4.53 cm²'],
          ['Terminal connection', 'Pressed terminal, 12 mm holes, no welds'],
        ]
      },
      {
        heading: 'Perforated Cage', rows: [
          ['Size', '2,890 × 150 mm'],
          ['Galvanizing', 'Hot-dip galvanized ≥80 microns (per IS 4736)'],
          ['Hole size', '≤3.5 mm diameter'],
          ['Net thickness', '≥1.5 mm'],
          ['Design', 'Leach-proof — retains EEM even in worst transport conditions'],
        ]
      },
      {
        heading: 'Earth Enhancement Material (EEM)', rows: [
          ['Graphite content', '45%'],
          ['Bentonite content', '30%'],
          ['Conductive cement', '15%'],
          ['Silicate content', '10%'],
          ['Resistivity', '<0.2 Ω-m'],
          ['Salt/sulphur', '<2%'],
          ['pH', '7–9'],
          ['Mesh size', '150–200'],
          ['Moisture content', '>10%'],
          ['Stable temperature range', '−10 to +60°C'],
        ]
      },
      {
        heading: 'Safety Features', rows: [
          ['Short-time current withstand', '20kA (rms) for 1 second'],
          ['Enameled coating dielectric', '20kV/mm — minimum 4 coats on top 150mm'],
          ['Step potential protection', 'Optional PVC cap available'],
          ['Toxicity', 'Non-toxic, non-explosive, environmentally neutral'],
        ]
      },
      {
        heading: 'Standards Compliance', rows: [
          ['IS 3043:1987', 'Code of practice for earthing'],
          ['IEC 62561-7', 'Earth electrode requirements'],
          ['IEEE 80-2000', 'Guide for substation grounding'],
          ['IS 1161, 2629, 4736, 13229', 'GI pipe and galvanizing standards'],
          ['NABL-tested', 'Key parameters independently tested'],
          ['GUVNL/GPRD', 'Designed to GUVNL specifications'],
        ]
      },
      {
        heading: 'Installation & Guarantee', rows: [
          ['Pit size', '200 mm auger pit'],
          ['Applications', 'Neutral, body, structure & LA earthing'],
          ['Installation record', 'FRP installation record board included'],
          ['Earth resistance guarantee', '±10% for 5 years'],
          ['Expected service life', '15 years'],
        ]
      }
    ],
    applications: ['Neutral earthing at substations', 'Body and structure earthing', 'Lightning arrester (LA) earthing', 'Distribution substations', 'Industrial and commercial earthing installations'],
  },
};

function loadProductDetail(productId) {
  const product = products[productId];
  if (!product) return;

  const page = document.getElementById('page-product-detail');
  if (!page) return;

  // Build benefits HTML
  const benefitImages = [
    'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&q=80&w=200',
    'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&q=80&w=200',
    'https://images.unsplash.com/photo-1581092335397-9583eb92d232?auto=format&fit=crop&q=80&w=200',
    'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&q=80&w=200'
  ];
  const benefitsHTML = product.benefits.map((b, i) => `
    <div class="benefit-item reveal">
      <div class="benefit-icon" style="background: transparent; width: 100px; height: 100px; min-width: 100px; padding: 0; overflow: hidden; border-radius: 8px; flex-shrink: 0;">
        <img src="${benefitImages[i % 4]}" alt="${b.title}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>
      <div>
        <h4>${b.title}</h4>
        <p>${b.text}</p>
      </div>
    </div>
  `).join('');

  // Build specs HTML
  const specsHTML = product.specs.map((section, i) => `
    <div class="spec-section reveal">
      <div class="spec-section-header" aria-expanded="${i < 3 ? 'true' : 'false'}" role="button" tabindex="0">
        <div class="section-accent"></div>
        ${section.heading}
        <svg class="spec-toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
      <div class="spec-section-body" style="max-height: ${i < 3 ? '9999px' : '0'}">
        <table class="spec-table" aria-label="${section.heading} specifications">
          <tbody>
            ${section.rows.map(([label, value]) => `
              <tr>
                <td>${label}</td>
                <td>${value}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `).join('');

  // Applications
  const appsHTML = product.applications.map(a => `<li>✓ ${a}</li>`).join('');

  // Data accuracy note
  const noteHTML = product.note ? `<div class="data-flag">${product.note}</div>` : '';

  page.innerHTML = `
    <!-- Product Detail Hero -->
    <section class="product-detail-hero" aria-labelledby="product-detail-name">
      <div class="container">
        <div class="breadcrumb">
          <span class="back-btn" role="button" tabindex="0" onclick="navigate('products')" data-nav-link="products">
            ← Back to Products
          </span>
        </div>
        <div class="product-detail-header">
          <div class="product-detail-info">
            <div class="product-detail-badge">${product.category}</div>
            <h1 class="product-detail-title" id="product-detail-name">${product.name}</h1>
            <p class="product-detail-lead">${product.subtitle}</p>
            <p class="product-detail-lead" style="margin-top:0">${product.description}</p>
            ${noteHTML}
            <div style="margin-top: 1.5rem; display:flex; gap:0.75rem; flex-wrap:wrap;">
              <button class="btn btn-primary btn-lg" onclick="navigate('contact')" data-nav-link="contact">
                Enquire Now →
              </button>
              <button class="btn btn-outline btn-lg" onclick="navigate('contact')" data-nav-link="contact">
                Request Technical Details
              </button>
            </div>
          </div>
          <div class="product-detail-img-wrap">
            <img class="product-detail-img" src="${product.img}" alt="${product.imgAlt}" loading="lazy">
          </div>
        </div>
      </div>
    </section>

    <!-- Benefits -->
    <section class="section-pad bg-grey" aria-label="Key benefits of ${product.name}">
      <div class="container">
        <div class="section-header">
          <p class="eyebrow">Key Benefits</p>
          <h2 class="section-title">Why Choose <span>${product.name}</span></h2>
        </div>
        <div class="benefits-grid">
          ${benefitsHTML}
        </div>
      </div>
    </section>

    <!-- Technical Specifications -->
    <section class="section-pad" id="specifications" aria-label="Technical specifications">
      <div class="container">
        <div class="section-header">
          <p class="eyebrow">Technical Specifications</p>
          <h2 class="section-title">Complete <span>Specification</span></h2>
          <p class="section-lead">All values taken directly from the APS Techno Services product catalog (2026). Contact us to confirm the latest specifications or to discuss customisation options.</p>
        </div>
        ${specsHTML}
      </div>
    </section>

    <!-- Applications -->
    <section class="section-pad bg-grey" aria-label="Applications">
      <div class="container">
        <div class="section-header" style="margin-bottom:1.5rem">
          <p class="eyebrow">Applications</p>
          <h2 class="section-title">Where It's <span>Used</span></h2>
        </div>
        <ul class="tag-list" style="gap:0.75rem">
          ${product.applications.map(a => `<li class="tag">${a}</li>`).join('')}
        </ul>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta-banner" aria-label="Contact APS Techno Services">
      <div class="container">
        <h2>Ready to Specify ${product.name}?</h2>
        <p>Send us your substation details or call us directly — our engineers will respond within one business day.</p>
        <div class="btn-row">
          <button class="btn btn-outline-dark btn-lg" onclick="navigate('contact')" data-nav-link="contact">
            Send an Enquiry
          </button>
          <a class="btn btn-outline-dark btn-lg" href="tel:+919021535777"><svg xmlns="http://www.w3.org/2000/svg" width="1.2em" height="1.2em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: text-bottom; margin-right: 6px;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> +91 90 21 535 777</a>
        </div>
      </div>
    </section>
  `;

  initAccordions();
  initReveal();
}

/* ===================================================
   6. SCROLL REVEAL
   =================================================== */
function initReveal() {
  const elements = document.querySelectorAll('.page-section.active .reveal');
  if (!elements.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  elements.forEach(el => observer.observe(el));
}

/* ===================================================
   7. ENQUIRY FORM
   =================================================== */
const enquiryForm = document.getElementById('enquiry-form');

function validateField(field) {
  const group = field.closest('.form-group');
  if (!group) return true;

  const errMsg = group.querySelector('.form-error-msg');
  let valid = true;
  let message = '';

  if (field.required && !field.value.trim()) {
    valid = false;
    message = 'This field is required.';
  } else if (field.type === 'email' && field.value.trim()) {
    const emailRE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRE.test(field.value)) {
      valid = false;
      message = 'Please enter a valid email address.';
    }
  } else if (field.type === 'tel' && field.value.trim()) {
    const telRE = /^[+\d\s\-()]{8,20}$/;
    if (!telRE.test(field.value)) {
      valid = false;
      message = 'Please enter a valid phone number.';
    }
  }

  group.classList.toggle('error', !valid);
  if (errMsg) errMsg.textContent = message;
  return valid;
}

if (enquiryForm) {
  // Real-time validation
  enquiryForm.querySelectorAll('input, select, textarea').forEach(field => {
    field.addEventListener('blur', () => validateField(field));
    field.addEventListener('input', () => {
      if (field.closest('.form-group').classList.contains('error')) {
        validateField(field);
      }
    });
  });

  enquiryForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const fields = enquiryForm.querySelectorAll('input[required], select[required], textarea[required]');
    let allValid = true;

    fields.forEach(f => {
      if (!validateField(f)) allValid = false;
    });

    if (!allValid) return;

    // Build mailto link
    const data = Object.fromEntries(new FormData(enquiryForm));
    const subject = encodeURIComponent(`Enquiry from ${data.name || 'Website'} — ${data.solution || 'General'}`);
    const body = encodeURIComponent(
      `Name: ${data.name || ''}\n` +
      `Organisation: ${data.org || ''}\n` +
      `Phone: ${data.phone || ''}\n` +
      `Email: ${data.email || ''}\n` +
      `Solution of Interest: ${data.solution || ''}\n` +
      `State / Location: ${data.state || ''}\n\n` +
      `Message:\n${data.message || ''}\n\n` +
      `---\nSubmitted via apstechnoservices.com`
    );

    // Show success message
    const formBody = document.getElementById('enquiry-form-body');
    const successMsg = document.getElementById('enquiry-success');
    if (formBody) formBody.style.display = 'none';
    if (successMsg) successMsg.classList.add('show');

    // Open mailto as fallback after brief delay
    setTimeout(() => {
      window.location.href = `mailto:info.apstech@gmail.com?subject=${subject}&body=${body}`;
    }, 800);
  });
}

/* ===================================================
   8. COUNTER ANIMATION (stats)
   =================================================== */
function animateCounter(el) {
  const target = parseInt(el.dataset.target, 10);
  const duration = 1500;
  const step = Math.ceil(target / (duration / 16));
  let current = 0;
  const suffix = el.dataset.suffix || '';
  const prefix = el.dataset.prefix || '';

  const interval = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = prefix + current.toLocaleString('en-IN') + suffix;
    if (current >= target) clearInterval(interval);
  }, 16);
}

function initCounters() {
  const counters = document.querySelectorAll('.page-section.active [data-counter]');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !entry.target.dataset.counted) {
        entry.target.dataset.counted = 'true';
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => observer.observe(c));
}

/* ===================================================
   9. INIT
   =================================================== */
document.addEventListener('DOMContentLoaded', () => {
  // Show home by default
  navigate('home');

  // Init accordions that exist on page load
  initAccordions();

  // Init counters
  initCounters();

  // Init keyboard nav for spec headers
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const header = e.target.closest('.spec-section-header');
      if (header) {
        e.preventDefault();
        header.click();
      }
    }
  });

  // Re-init counters on page change
  document.querySelectorAll('[data-nav-link]').forEach(link => {
    link.addEventListener('click', () => setTimeout(initCounters, 200));
  });
});

