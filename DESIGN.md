# University Technology Festival · Design system

**Direction: Ink, Parchment & Ember.** A premium, editorial identity for a university technology festival:
- Bold black bands open every page.
- Warm beige surfaces carry the content.
- A restrained burnt-orange accent marks actions, codes and the active state.

Premium comes from sharp serif display type, generous space and very few colours. There are no gradients used as decoration, no stock imagery and no visual effects without a purpose.

The owner approved this palette on 2026-12-17; it replaces the earlier *Midnight & Aurora* direction. The owner may edit this file at any time, and every later change follows it.

The tokens are implemented in `Frontend/src/styles.css`. If this file and the CSS disagree, this file wins and the CSS is fixed.

## Fixed rules

1. **P38 wording is fixed.** These are never renamed, shortened, turned into icons or hidden behind tooltips:
   - **Screen headings:** Home, Events, Event Details, Sign In, Register, Participant Dashboard, My Profile, Organizer Dashboard, Manage Events, Admin Dashboard, Users.
   - **Field labels.**
   - **Action names:** Register, Sign In, Sign Out, Create Event, Save, Publish, Unpublish, Create User, Advance Clock, Browse Events, Clear Filters.
2. **Event codes, times and fees** always use the monospace font, so A10 and A2 are easy to tell apart.
3. **Contrast:** every text and background pair meets WCAG AA, which is 4.5:1 for normal text and 3:1 for large text and UI outlines. `Frontend/tests/design.test.js` reads the tokens from the CSS and checks every pair the components use.
4. **Every action works by keyboard, by touch and at 320 px wide.** Touch targets are at least 44 × 44 px.
5. **Assets:** the identity uses no logos, images or third-party UI kits. The brand is a typographic wordmark: *University Technology* in serif with *Festival* in ember italic, plus a monospace `P38` tag. The tag is hidden below 480 px.
6. **Motion:** purposeful and short. Every animation and transition is removed under `prefers-reduced-motion: reduce`.

## Colour

The proposed palette was adopted. Two values were adjusted to keep AA contrast:
- **Muted text:** `#71675C` became `#6B6157`, so it stays readable on sunken surfaces.
- **Accent as text:** `#B54A25` reaches only 4.47:1 on the beige page. Text in the accent colour uses `--accent-text` instead.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#151412` | Header, page-heading bands, primary buttons, clock panel |
| `--ink-raised` | `#24221F` | Raised panels on ink, hover on ink |
| `--ink-line` | `#3A3632` | Hairlines and outlines on ink |
| `--ink-soft` | `#D9CEBC` | Body text and navigation on ink |
| `--ink-muted` | `#A89D8C` | Secondary text on ink |
| `--page` | `#F3EBDD` | Warm beige page background |
| `--surface` | `#FFFCF6` | Cards, inputs, tables; text on ink and accent |
| `--surface-sunken` | `#F8F2E7` | Table headers, stat tiles, read-only fields |
| `--border` | `#DCD1C0` | Card, table and divider borders |
| `--border-strong` | `#8C8070` | Input borders (3:1 or more on surface and page) |
| `--text` | `#25221E` | Body text |
| `--muted` | `#6B6157` | Hints and secondary text |
| `--accent` | `#B54A25` | Burnt orange: accent buttons, focus ring, active marks, progress |
| `--accent-hover` | `#9C3D1C` | Accent button hover |
| `--accent-text` | `#9C3D1C` | Links, eyebrows and codes on light surfaces |
| `--accent-bright` | `#D97745` | Secondary orange: accent text and focus ring on ink |
| `--accent-soft` | `#F7E4D8` | Accent tint (selected row, info banner) |
| `--danger` / `--danger-soft` | `#A3262A` / `#FBE8E5` | Errors, rejected actions |
| `--success` / `--success-soft` | `#2C6A3F` / `#E3EEDC` | Saved, created, **Open** |
| `--warning` / `--warning-soft` | `#80560A` / `#F6E8C8` | **Upcoming** |
| `--neutral` / `--neutral-soft` | `#5A5248` / `#ECE4D7` | **Closed** |
| `--draft` / `--draft-soft` | `#8E3A1B` / `#F6E1D5` | **Draft** |

**State badges** are pill-shaped, in uppercase monospace, with a leading dot. The badge always shows the state's word, so colour is never the only signal:
- **Open:** the dot pulses gently.
- **Draft:** the dot is hollow.

## Typography

Fonts are self-hosted from npm under the SIL Open Font License. They make no CDN requests and use `font-display: swap`.

| Token | Font | Used for |
|---|---|---|
| `--font-display` | Instrument Serif, then Georgia, serif | h1, hero title, wordmark, section titles, card titles, statistics |
| `--font-sans` | Geist Variable, then system UI fonts | Interface and body text, h2–h3 |
| `--font-mono` | Geist Mono Variable, then ui-monospace | Codes, times, fees, eyebrows, table headers, badges |

The base size is 16 px. Line height is 1.6 for body text and 1.12 for headings.

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 0.78rem | Eyebrows, captions |
| `--text-sm` | 0.875rem | Hints, field errors, tables |
| `--text-md` | 1rem | Body, inputs, buttons |
| `--text-lg` | 1.25rem | h3, card titles |
| `--text-xl` | 1.5rem | h2 |
| `--text-2xl` | clamp(2.5rem, 5.5vw, 3.75rem) | h1 (Instrument Serif 400) |
| `--text-hero` | clamp(2.75rem, 7.5vw, 5.25rem) | Home festival title |

## Space, shape and depth

- **Spacing:** a 4 px scale, `--space-1` to `--space-9`: 4, 8, 12, 16, 24, 32, 48, 64 and 96 px.
- **Radii:**
  - `--radius-sm` is 6 px.
  - `--radius-md` is 10 px, for inputs and tiles.
  - `--radius-lg` is 16 px, for cards.
  - Buttons and badges are pills.
- **Shadows:**
  - `--shadow` is a soft, warm shadow for cards.
  - `--shadow-lift` is used on hover and for the authentication panel.
- **Widths:**
  - Content is at most 1180 px (`--content`).
  - Form cards are at most 480 px.
  - Text is at most 68 characters per line.
- **Breakpoints:**
  - **900 px:** navigation folds into the Menu button, event tables become stacked cards, and the hero and detail layouts become one column.
  - **720 px:** card padding tightens and definition lists stack.
  - **480 px:** the wordmark tag is hidden and the Home figures sit in two columns.

## Layout patterns

- **Page-heading band:** every view starts with a full-width ink band holding:
  - an eyebrow in the ember colour;
  - the exact P38 heading in the display serif;
  - an optional lead.

  The band reaches the edges through `border-image`, so it never causes sideways scrolling. Inside cards (Sign In, Register, Access denied) the heading is plain.
- **Home:**
  - **Ink hero:** the h1 *Home* is set as a small label, the festival title as the hero, then dates and Profile ID, Browse Events (accent), Register and Sign In, and the festival clock panel.
  - **Figures row:** published total and the three days.
  - **Next registration deadlines:** up to three event cards.
- **Events:**
  - A filter card holds Search, Format, State, Sort and Clear Filters.
  - The result bar shows the count in display serif and the page number.
  - A responsive grid of event cards, with Previous and Next pagination.
- **Event Details:**
  - A breadcrumb in the band, the title and a state badge.
  - A two-column layout: the description card, plus a sticky Registration card listing every field and a registration-window bar driven by the stored clock.
- **Dashboards:** a clock panel, statistic tiles with display-serif numbers and an ink Total tile, cards and tables.
- **Sign In and Register:** a split panel, with an ink brand aside beside the form card. Below 820 px the aside shrinks to the wordmark.

## Components

| Component | Class | Anatomy and states |
|---|---|---|
| Skip link | `.skip-link` | First focusable element; visible only on focus; jumps to `#main-content`. |
| Header | `.site-header` | Sticky ink bar with the wordmark and navigation. |
| Navigation | `.site-nav` | Links in `--ink-soft`. On hover they turn surface-coloured on `--ink-raised`. The active page (`aria-current="page"`) gets an ember underline that grows in. Sign Out is an outlined pill. |
| Menu button | `.menu-toggle` | Shown below 900 px. A button with `aria-expanded` and `aria-controls`, labelled "Menu". Its bars become a cross when open, and the menu drops in and closes after navigating. |
| Card | `.card` | Surface, 1 px border, 16 px radius, soft shadow. |
| Event card | `.event-card` | Mono code and badge, serif title link (the whole card is clickable), then Format, Entry Fee and Closing Time. On hover or focus it lifts 3 px with an ember border and an arrow appears. |
| Button | `.button` | Pill, at least 44 px tall. Variants: `--primary` (ink), `--accent` (burnt orange), `--secondary` (outline), `--light` (outline on ink), `--quiet` (text). Press: scale 0.98. Disabled: 55% opacity. |
| Field | `.field` | Label, control, hint and error. Focus: ember border with a soft ring. Invalid: danger border and tint. Read-only: dashed border on sunken. |
| Banner | `.banner--error`, `--success`, `--info` | Tinted box with a 4 px left bar; drops in. |
| Table | `.table-wrap > .table` | Mono uppercase header on sunken; row hover; the selected row is tinted with an ember bar. `.table--stack` becomes cards below 900 px. |
| Statistic | `.stats > .stat` | Sunken tile with a label or badge and a large serif number. `.stat--total` is ink. |
| Clock | `.clock` | Ink panel with an ember label, large mono time, serif date and faint concentric rings. |
| Skeleton | `.skeleton`, `.event-card--skeleton` | Warm shimmer placeholders while results load. |
| Empty state | `.empty` | Dashed sunken box with a serif title, explanation and optional action. |
| Loading | `.loading` | Line with a small ember spinner; `role="status"`. |

## Motion

| Motion | Where | Timing |
|---|---|---|
| Rise (fade and 10 px up) | Page header items, cards, statistics, event cards; staggered by 50–60 ms | 520 ms, ease-out |
| Lift | Event cards and statistic tiles on hover or focus | 180–220 ms |
| Drop in | Mobile menu, banners, field errors | 200–240 ms |
| Grow | Navigation underline, registration-window bar | 220 ms / 900 ms |
| Shimmer | Skeletons | 1.4 s loop |
| Pulse | Open badge dot | 1.8 s loop |

Under `prefers-reduced-motion: reduce`, every animation and transition is set to none. The design test and the browser check both verify this.

## Accessibility checklist for every view

- One h1 per view with the exact P38 screen name; h2 for sections.
- Every input has a visible `<label>`. Hints and errors are linked with `aria-describedby`.
- Errors explain what to fix, and the server's reason is shown as it is.
- Focus order follows the visual order, and the focus ring is never removed: ember on light, bright ember on ink.
- Result counts sit inside `aria-live="polite"`.
- Test at 390, 834 and 1440 px wide, and with the keyboard only.
