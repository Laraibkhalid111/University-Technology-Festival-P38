# University Technology Festival · Design system

**Direction: Stripe-style, built with Aceternity UI.** A clean financial-product look for a university technology festival:
- White surfaces with hairline rules carry the content.
- Navy panels hold the festival clock, the sign-in brand and each event card's header.
- One indigo accent marks actions, links and the active state.
- The Home page opens on a clean white hero with a ribbon of thin indigo, violet and pink lines flowing behind it.

Premium comes from a sharp sans-serif with a matching monospace, generous space, quiet shadows and very few colours. Motion is decorative only and always optional.

The owner chose this direction on 2026-12-23. It replaces *Ink, Parchment & Ember* (approved 2026-12-17). The extracted Stripe reference, with its evidence, is in `DESIGN-STRIPE.md`. The owner may edit this file at any time, and every later change follows it.

The tokens are implemented in `Frontend/src/styles.css`. If this file and the CSS disagree, this file wins and the CSS is fixed.

## Fixed rules

1. **P38 wording is fixed.** These are never renamed, shortened, turned into icons or hidden behind tooltips:
   - **Screen headings:** Home, Events, Event Details, Sign In, Register, Participant Dashboard, My Profile, Organizer Dashboard, Manage Events, Admin Dashboard, Users.
   - **Field labels.**
   - **Action names:** Register, Sign In, Sign Out, Create Event, Save, Publish, Unpublish, Create User, Advance Clock, Browse Events, Clear Filters.
2. **Event codes, times and fees** always use the monospace font, so A10 and A2 are easy to tell apart.
3. **Contrast:** every text and background pair meets WCAG AA, which is 4.5:1 for normal text and 3:1 for large text and UI outlines. `Frontend/tests/design.test.js` reads the tokens from the CSS and checks every pair the components use.
4. **Every action works by keyboard, by touch and at 320 px wide.** Touch targets are at least 44 × 44 px.
5. **Components and assets:**
   - Interactive and decorative components come only from **Aceternity UI**. They are ported to JavaScript in the flat `Frontend/src` folder and keep a note of every change from the original.
   - **One approved exception (2026-12-25):** the Home hero's Lines Gradient (`LinesGradient.jsx`) is an original component. The owner chose it because Aceternity's Lines Gradient Shader block is paid. No code from that block is used.
   - No other UI kit, logo, stock image or Stripe asset is used.
   - The brand is a typographic wordmark: *University Technology* with *Festival* in indigo italic, plus a monospace `P38` tag. The tag is hidden below 480 px.
6. **Motion:** purposeful and short. Every CSS animation and transition is removed under `prefers-reduced-motion: reduce`. Motion-driven components follow the same setting, through `reducedMotion="user"` or by switching themselves off.

## Colour

The token names are unchanged from the previous design, so every component keeps its meaning. The values are Stripe-derived:
- **Primary:** `#533AFD`, text `#061B31` and the shadows come from stripe.com.
- **Navy:** `#0A2540` is Stripe's familiar dark navy.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0A2540` | Navy: clock panel, sign-in aside, event-card header, Total statistic |
| `--ink-raised` | `#163556` | Raised panels on navy |
| `--ink-line` | `#2B4A6E` | Hairlines and outlines on navy |
| `--ink-soft` | `#C9D6E3` | Body text on navy |
| `--ink-muted` | `#9FB3C8` | Secondary text on navy |
| `--page` | `#F6F9FC` | Page background (Stripe's pale grey) |
| `--surface` | `#FFFFFF` | Header, heading bands, cards, inputs, tables; text on navy and indigo |
| `--surface-sunken` | `#F1F5F9` | Table headers, stat tiles, read-only fields, navigation hover |
| `--border` | `#E3E8EE` | Hairlines: header, bands, cards, tables |
| `--border-strong` | `#8590A2` | Input borders (3:1 or more on surface and page) |
| `--text` | `#061B31` | Body text |
| `--muted` | `#50617A` | Leads, hints and secondary text |
| `--accent` | `#533AFD` | Indigo: primary buttons, focus ring, active marks |
| `--accent-hover` | `#4330E0` | Primary button hover |
| `--accent-text` | `#4B32F0` | Links, eyebrows, active navigation and secondary-button text |
| `--accent-bright` | `#A5A2FF` | Accent text and focus ring on navy, event codes on card headers |
| `--accent-soft` | `#EEEBFF` | Indigo tint: hover highlight, selected row, info banner |
| `--accent-line` | `#B9B9F9` | Secondary-button outline, event-card hover border (decorative; the label identifies the control) |
| `--danger` / `--danger-soft` | `#C0123C` / `#FDE8EC` | Errors, rejected actions |
| `--success` / `--success-soft` | `#0E6245` / `#DDF5EA` | Saved, created, **Open** |
| `--warning` / `--warning-soft` | `#8A4B00` / `#FCEFD6` | **Upcoming** |
| `--neutral` / `--neutral-soft` | `#4F5B6B` / `#EBEEF2` | **Closed** |
| `--draft` / `--draft-soft` | `#7A3FB8` / `#F3EAFD` | **Draft** |

**State badges** are pill-shaped, in uppercase monospace, with a leading dot. The badge always shows the state's word, so colour is never the only signal:
- **Open:** the dot pulses gently.
- **Draft:** the dot is hollow.

## Typography

Fonts are self-hosted from npm under the SIL Open Font License. They make no CDN requests.

| Token | Font | Used for |
|---|---|---|
| `--font-display` | Geist Variable, then SF Pro Display, system UI | h1, hero title, wordmark, section and card titles, statistics |
| `--font-sans` | Geist Variable, then SF Pro Display, system UI | Interface and body text |
| `--font-mono` | Geist Mono Variable, then ui-monospace | Codes, times, fees, eyebrows, table headers, badges |

Stripe's own typeface, Söhne, is proprietary. Geist is the open substitute, chosen on 2026-12-23 over Inter, Plus Jakarta Sans and Space Grotesk. It pairs with Geist Mono from the same family. The comparison is in the canvas "Festival fonts, cards and motion".

- **Headings:** h1 and the hero title use weight 500 with tight tracking (−0.025em, and −0.035em for the hero).
- **Line height:** the base size is 16 px, with 1.6 for body text and 1.12 for headings.

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 0.78rem | Eyebrows, captions |
| `--text-sm` | 0.875rem | Hints, field errors, tables |
| `--text-md` | 1rem | Body, inputs, buttons |
| `--text-lg` | 1.25rem | h3, card titles |
| `--text-xl` | 1.5rem | h2 |
| `--text-2xl` | clamp(2.5rem, 5.5vw, 3.75rem) | h1 |
| `--text-hero` | clamp(2.75rem, 7.5vw, 5.25rem) | Home festival title |

## Space, shape and depth

- **Spacing:** a 4 px scale, `--space-1` to `--space-9`: 4, 8, 12, 16, 24, 32, 48, 64 and 96 px.
- **Radii:**
  - `--radius-sm` is 4 px, for navigation items.
  - `--radius-md` is 6 px, for buttons, inputs and tiles.
  - `--radius-lg` is 8 px, for cards.
  - Badges stay pills.
- **Shadows** (Stripe's, as extracted):
  - `--shadow` is `0 1px 2px rgb(0 0 0 / 3%), 0 4px 24px rgb(0 0 0 / 6%)`, for cards.
  - `--shadow-lift` is `0 30px 45px -30px rgb(50 50 93 / 25%), 0 18px 36px -18px rgb(0 0 0 / 10%)`, for hover, the clock and the authentication panel.
- **Widths:**
  - Content is at most 1180 px (`--content`).
  - Form cards are at most 480 px.
  - Text is at most 68 characters per line.
- **Breakpoints:**
  - **1200 px:** navigation folds into the Menu button.
  - **900 px:** event tables become stacked cards, and the hero and detail layouts become one column.
  - **720 px:** card padding tightens and definition lists stack.
  - **480 px:** the wordmark tag is hidden and the Home figures sit in two columns.

## Layout patterns

- **Header:**
  - A sticky white bar at 88% opacity with a background blur and a hairline below.
  - The wordmark is on the left and the navigation on the right.
- **Page-heading band:** every view starts with a full-width white band holding:
  - an indigo monospace eyebrow;
  - the exact P38 heading;
  - an optional muted lead.

  A hairline closes the band. It reaches the edges through `border-image`, so it never causes sideways scrolling. Inside cards (Sign In, Register, Access denied) the heading is plain.
- **Home:**
  - **Hero:** a white stage bleeds to the window edges, with the Lines Gradient ribbon behind it.
    - At 900 px and wider, a mask fades the lines out on the left, so the title sits on plain white.
    - Below 900 px, the ribbon has its own strip under the actions and never runs behind a control.
    - The content is, in order: the h1 *Home* as a small indigo label, the festival title, the dates and Profile ID, the actions and the navy festival clock.
  - **Figures row:** the published total and the three days, above hairlines.
  - **Next registration deadlines:** up to three event cards with the Aceternity Card Hover Effect.
- **Events:**
  - A filter card holds Search, Format, State, Sort and Clear Filters.
  - The result bar shows the count and the page number.
  - A responsive grid of event cards with the Card Hover Effect, and Previous and Next pagination.
- **Event Details:**
  - A breadcrumb in the band, the title and a state badge.
  - A two-column layout: the description card, plus a sticky Registration card. Both have the Aceternity Glowing Effect.
- **Dashboards:**
  - A navy clock panel, then summary cards with the Glowing Effect: festival, accounts by role, event totals and personal details.
  - Statistic tiles, tables and forms.
- **Sign In and Register:** a split panel, with a navy brand aside beside the form card. Below 820 px the aside shrinks to the wordmark.

## Aceternity UI components

The sources come from the registry at `ui.aceternity.com/registry/<name>.json`. Each file's header lists its changes.

| Component | File | Used in | Notes |
|---|---|---|---|
| Aurora Background | `AuroraBackground.jsx` | Not used since 2026-12-25 | Replaced in the Home hero by the Lines Gradient. The file is kept. |
| Card Hover Effect | `HoverEffect.jsx` | Events grid, Home deadlines | Renders any item; the `EventCard` link is unchanged. Keyboard focus shows the highlight. Uses LazyMotion and `reducedMotion="user"`. |
| Glowing Effect | `GlowingEffect.jsx` (`CardGlow`) | Summary cards with `.card--glow` | A conic gradient edge follows the pointer. It ignores the pointer, is hidden from assistive technology, and switches off under reduced motion. |
| Input | `AceInput.jsx` | Every text-like field (text, email, password, search, number, date, time) | A pointer glow around the field. The field keeps the `.field input` border, focus ring and `aria-invalid` styles. The ref is forwarded, so `register()` works unchanged. |
| Label | `AceLabel.jsx` | Every field label | Renders a native `<label>`, so `htmlFor` association is unchanged. |

**Lines Gradient** (`LinesGradient.jsx`, the owner-approved exception above):
- **What it draws:** a canvas ribbon of thin lines with an indigo, violet and pink gradient, rising from bottom left to top right, narrowing, widening and waving. It is sized in device pixels, so it stays sharp on 4K and Retina screens.
- **Accessibility:** it is decorative only. It is `aria-hidden` and ignores the pointer.
- **Motion:** it pauses while the tab is hidden or the hero is off-screen, and draws one still frame under reduced motion.

**Support files:**
- `cn.js`: Aceternity's class helper.
- `tailwind.css`: Tailwind theme and utilities without preflight, plus the aurora keyframes.
- `motionFeatures.js`: Motion features, loaded lazily.

**Native controls:** checkboxes, `<select>` and `<textarea>` stay native and styled by `styles.css`, because Aceternity has no equivalents.

## Components

| Component | Class | Anatomy and states |
|---|---|---|
| Skip link | `.skip-link` | First focusable element; visible only on focus; jumps to `#main-content`. |
| Header | `.site-header` | Sticky white blurred bar with a hairline, the wordmark and the navigation. |
| Navigation | `.site-nav` | Text links in `--text`, hover on `--surface-sunken`. The active page (`aria-current="page"`) is indigo, with an indigo underline that grows in. Sign Out is outlined. |
| Menu button | `.menu-toggle` | Shown below 1200 px. A button with `aria-expanded` and `aria-controls`, labelled "Menu". Its bars become a cross when open, and the menu drops in and closes after navigating. |
| Card | `.card` | White, 1 px hairline border, 8 px radius, Stripe shadow. `.card--glow` adds the Glowing Effect. |
| Event card | `.event-card` | A navy header band holds the mono code in bright indigo and the state badge. Then come the title link (the whole card is clickable), Format, Entry Fee and Closing Time. On hover or focus it lifts 3 px with an indigo-line border; the Card Hover Effect tints the space behind it. |
| Button | `.button` | 6 px radius, weight 500, at least 44 px tall. Disabled: 55% opacity. Variants:<br>• `--primary` and `--accent`: indigo, white text, indigo glow on hover.<br>• `--secondary` and `--light`: white with an indigo-line outline and indigo text.<br>• `--quiet`: indigo text, with an indigo tint on hover. |
| Field | `.field` | Aceternity Label and Input, then the hint and error. Focus: indigo border and ring. Invalid: danger border and tint. Read-only: dashed border on sunken. |
| Banner | `.banner--error`, `--success`, `--info` | Tinted box with a 4 px left bar; drops in. |
| Table | `.table-wrap > .table` | Mono uppercase header on sunken; row hover; the selected row is tinted with an indigo bar. `.table--stack` becomes cards below 900 px. |
| Statistic | `.stats > .stat` | Sunken tile with a label or badge and a large number. `.stat--total` is navy. |
| Clock | `.clock` | Navy panel with the lift shadow, an indigo-bright label, a large mono time, the date and faint concentric rings. |
| Skeleton | `.skeleton`, `.event-card--skeleton` | Shimmer placeholders while results load. |
| Empty state | `.empty` | Dashed sunken box with a title, an explanation and an optional action. |
| Loading | `.loading` | Line with a small indigo spinner; `role="status"`. |

## Motion

| Motion | Where | Timing |
|---|---|---|
| Line flow | Home hero background (Lines Gradient) | Continuous, slow; paused off-screen |
| Hover highlight | Event grids (Card Hover Effect) | 150 ms in, 150 ms out after 200 ms |
| Pointer glow | Inputs and `.card--glow` cards | Follows the pointer; Glowing Effect eases over 2 s |
| Rise (fade and 10 px up) | Page header items, cards, statistics, event cards; staggered by 50–60 ms | 520 ms, ease-out |
| Lift | Event cards and statistic tiles on hover or focus | 180–220 ms |
| Drop in | Mobile menu, banners, field errors | 200–240 ms |
| Grow | Navigation underline, registration-window bar | 220 ms / 900 ms |
| Shimmer | Skeletons | 1.4 s loop |
| Pulse | Open badge dot | 1.8 s loop |

Under `prefers-reduced-motion: reduce`:
- Every CSS animation and transition is set to none.
- The Card Hover Effect follows Motion's `reducedMotion="user"`.
- The Glowing Effect turns itself off.
- The Lines Gradient draws one still frame.

## Accessibility checklist for every view

- One h1 per view with the exact P38 screen name; h2 for sections.
- Every input has a visible `<label>`. Hints and errors are linked with `aria-describedby`.
- Errors explain what to fix, and the server's reason is shown as it is.
- Focus order follows the visual order, and the focus ring is never removed: indigo on light, bright indigo on navy.
- Decorative Aceternity layers are `aria-hidden` and ignore the pointer.
- Result counts sit inside `aria-live="polite"`.
- Test at 320, 390, 834 and 1440 px wide, and with the keyboard only.
