# Stripe-style reference · University Technology Festival

The owner asked for a UI-only restyle in the style of Stripe, using components from Aceternity UI only. This file records the extracted reference and how the app applies it.

On 2026-12-23 the owner approved this direction, and `DESIGN.md` was rewritten to match. `DESIGN.md` is the specification. This file keeps the extraction evidence.

## Source and capture

- **Page:** https://stripe.com, captured 2026-12-23 with Firecrawl (`branding`, `markdown` and a viewport screenshot).
- **Screenshot:** 1920 × 1080 desktop viewport, inspected.
- **Not inspected:** mobile layout, hover states and motion timing. These are not claimed.

## Extracted values

| Role | Value | Evidence |
|---|---|---|
| Primary / link | `#533AFD` | branding.colors.primary, link |
| Text | `#061B31` | branding.colors.textPrimary |
| Secondary surface | `#E5EDF5` | branding.colors.secondary, card background |
| Background | `#FFFFFF` | branding.colors.background |
| Primary button | `#533AFD` fill, white text, 4px radius, no shadow | branding.components.buttonPrimary |
| Secondary button | white fill, `#533AFD` text, `#B9B9F9` border, 4px radius | branding.components.buttonSecondary |
| Card | 6px radius | branding.components.card |
| Shadow lg | `0 4px 24px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.03)` | branding.shadows.lg |
| Shadow xl | `0 30px 45px -30px rgba(50,50,93,.25), 0 18px 36px -18px rgba(0,0,0,.1)` | branding.shadows.xl |
| Typeface | Söhne (proprietary), then SF Pro Display | branding.typography |
| Type scale | h1 48px, h2 32px, h3 26px | branding.typography.fontSizes |
| Spacing base | 12px | branding.spacing.baseUnit |

## Visual estimates from the screenshot

These are observations, not exact CSS:
- **Header:** white with a hairline bottom rule. Logo and plain-text menu on the left, compact buttons on the right.
- **Hero:** large left-aligned headline. The second sentence is set in a lighter slate, and a multicolour ribbon (indigo, violet, pink, orange) sweeps the top right.
- **Guides:** thin vertical lines mark the content column. A row of logos sits between hairlines.

## How the app applies it

- **Colour tokens:** the token names from `DESIGN.md` are kept, with Stripe-derived values. They are in `Frontend/src/styles.css` `:root`.
  - Every value passes the WCAG AA pairs in `Frontend/tests/design.test.js`.
  - Ink (`#0A2540`) is Stripe-style navy, used for the clock and the auth side panel.
  - Accent text is `#4B32F0`, slightly darker than `#533AFD`, for extra margin.
- **Typeface:** Inter Variable is an open substitute for Söhne, which cannot be licensed here. Geist Mono stays for codes, fees and times.
- **Radii and shadows:** 4 / 6 / 8 px radii and the two extracted Stripe shadows.
- **Stripe layer:** one section at the end of `styles.css` gives a white blurred sticky header, white heading bands with a hairline, indigo primary buttons and white secondary buttons with an indigo outline.

### Aceternity UI components used

Each was ported from the registry at `ui.aceternity.com/registry/<name>.json` into JavaScript in the flat `src` folder.

| Component | File | Where |
|---|---|---|
| Aurora Background | `AuroraBackground.jsx` | Home hero (Stripe's gradient ribbon), recoloured indigo, violet and pink |
| Card Hover Effect | `HoverEffect.jsx` | Events grid and Home deadlines; reuses `EventCard`; keyboard focus also highlights |
| Input | `AceInput.jsx` | Sign In and Register text fields (pointer glow); field styles and error states unchanged |
| Label | `AceLabel.jsx` | Sign In and Register labels (native `<label>`) |

Phase 2 extended Input and Label to every text-like field and label in the app, and added the **Glowing Effect** (`GlowingEffect.jsx`) to the summary cards. `DESIGN.md` lists every use.

Aceternity's support code:
- `cn.js`
- `tailwind.css`: Tailwind theme and utilities without preflight, plus the aurora keyframes.
- `motionFeatures.js`: Motion features loaded lazily.

### What stays fixed

- All P38 wording, routes, API calls, validation and markup semantics stay unchanged.
- Animations stop under `prefers-reduced-motion`: CSS for the aurora, Motion's `reducedMotion="user"` for the hover effect.

## Unresolved

- **Native controls:** `<select>`, `<textarea>` and checkboxes stay native, because Aceternity has no equivalents.
- **Typeface:** Stripe's Söhne is replaced by Geist (Inter until 2026-12-23).
