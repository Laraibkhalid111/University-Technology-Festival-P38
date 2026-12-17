# The Fifth Dimension 2027 · Design system

**Direction: Midnight & Aurora.** A calm, editorial interface: a deep ink header band, a warm off-white page, white cards and one violet accent. A thin violet-to-teal aurora gradient is the only decoration. Premium comes from restraint: sharp type, generous space, few colours.

The owner approved this direction on 2026-12-17 and may edit this file at any time. Every phase follows it. The tokens are implemented in `Frontend/src/styles.css`. If this file and the CSS disagree, this file wins, and the CSS gets fixed.

## Fixed rules

1. **P38 wording is fixed.** These are never renamed, shortened, restyled into icons or hidden behind tooltips:
   - Screen headings: Home, Events, Event Details, Sign In, Register, Participant Dashboard, My Profile, Organizer Dashboard, Manage Events, Admin Dashboard, Users.
   - Field labels.
   - Action names: Register, Sign In, Sign Out, Create Event, Save, Publish, Unpublish, Create User, Advance Clock, Browse Events, Clear Filters.
2. **Event codes, times and fees** always use the monospace font, so A10 and A2 are easy to tell apart.
3. **Contrast:** every text/background pair meets WCAG AA (4.5:1 for normal text, 3:1 for large text and UI outlines). `Frontend/tests/design.test.js` checks the token pairs.
4. **Every action works by keyboard, by touch and at 320 px wide.** Touch targets are at least 44 × 44 px.
5. **Assets:** no logos, images or third-party UI kits. The brand is a typographic wordmark: *The Fifth Dimension 2027*.
6. **Motion:** short colour and shadow transitions only, all removed under `prefers-reduced-motion`.

## Typography

Fonts are self-hosted from npm (SIL Open Font License), with no CDN requests, and use `font-display: swap`.

| Token | Font | Used for |
|---|---|---|
| `--font-display` | Instrument Serif, then Georgia, serif | Page titles (h1), wordmark, hero |
| `--font-sans` | Geist Variable, then system UI fonts | All interface and body text, h2–h3 |
| `--font-mono` | Geist Mono Variable, then ui-monospace | Event codes, festival clock, times, fees |

Scale: 16 px base, ratio 1.25. Line height is 1.6 for body text and 1.15 for headings.

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 0.8rem | Badges, captions |
| `--text-sm` | 0.875rem | Hints, table headers, field errors |
| `--text-md` | 1rem | Body, inputs, buttons |
| `--text-lg` | 1.25rem | h3, card titles |
| `--text-xl` | 1.5rem | h2 (Geist, weight 600) |
| `--text-2xl` | clamp(2.25rem, 5vw, 3.25rem) | h1 (Instrument Serif, weight 400) |
| `--text-hero` | clamp(2.75rem, 8vw, 5rem) | Home hero title |

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0E1116` | Header band, primary buttons, strongest text |
| `--ink-soft` | `#C9CCD6` | Inactive navigation on ink |
| `--page` | `#F7F6F2` | Page background |
| `--surface` | `#FFFFFF` | Cards, inputs, tables |
| `--surface-sunken` | `#F1EFE9` | Table header, definition-list rows |
| `--border` | `#E4E2DA` | Card and table borders |
| `--border-strong` | `#8E8A80` | Input borders (3:1 against white) |
| `--text` | `#16181D` | Body text |
| `--muted` | `#5B606B` | Hints, secondary text |
| `--accent` | `#5B3DF5` | Links, active navigation, focus ring |
| `--accent-hover` | `#4728E0` | Link hover |
| `--accent-soft` | `#EFEBFF` | Accent tint |
| `--aurora` | `linear-gradient(90deg, #7C5CFF, #19B8A8)` | Hairline under the header, hero accent only |
| `--danger` / `--danger-soft` | `#B42318` / `#FEF3F2` | Errors, rejected actions |
| `--success` / `--success-soft` | `#0F7B4F` / `#E7F6EE` | Saved, created, Open |
| `--warning` / `--warning-soft` | `#8A5A00` / `#FFF6E0` | Upcoming, cautions |
| `--neutral` / `--neutral-soft` | `#4A4F59` / `#EEEFF2` | Closed |
| `--draft` / `--draft-soft` | `#5B3DF5` / `#EFEBFF` | Draft |

State badges (for later phases): **Open** uses success, **Upcoming** uses warning, **Closed** uses neutral and **Draft** uses draft. The badge always shows the state's word; colour is never the only signal.

## Space, shape and depth

- **Spacing:** a 4 px scale. `--space-1` = 4 px, `-2` = 8, `-3` = 12, `-4` = 16, `-5` = 24, `-6` = 32, `-7` = 48, `-8` = 64.
- **Radii:** `--radius-sm` = 6 px (badges), `--radius-md` = 10 px (inputs, buttons), `--radius-lg` = 14 px (cards).
- **Shadow:** `--shadow` = `0 1px 2px rgb(14 17 22 / 6%), 0 8px 24px rgb(14 17 22 / 6%)`. Use it on cards only.
- **Widths:** content is at most 1120 px (`--content`). Form cards are at most 480 px (`--form`). Text is at most 68 characters per line.
- **Breakpoint:** 720 px. Below it, navigation collapses into a menu button, and forms and grids become one column.

## Components

| Component | Class | Anatomy and states |
|---|---|---|
| Skip link | `.skip-link` | First focusable element; visible only on focus; jumps to `#main-content`. |
| Header | `.site-header` | Ink band with the wordmark (`.wordmark`, display font) and the main navigation; aurora hairline below. |
| Navigation | `.site-nav` | Links in `--ink-soft`. Hover: white. Active page (`aria-current="page"`): white text with a 2 px accent underline. Sign Out is a quiet button in the same row. |
| Menu button | `.menu-toggle` | Shown below 720 px. It's a `button` with `aria-expanded` and `aria-controls`, and it's labelled "Menu". The menu closes after navigating. |
| Page header | `.page-header` | Eyebrow (`.eyebrow`, small caps text in the accent colour), then the h1 in the display font, then an optional lead paragraph (`.lead`, muted). |
| Card | `.card` | Surface, 1 px border, `--radius-lg`, shadow, 24–32 px padding. `.card--form` is limited to the form width. |
| Button | `.button` | At least 44 px tall, `--radius-md`, Geist weight 600. Variants: `.button--primary` (ink, white text), `.button--secondary` (outline), `.button--quiet` (text only). Disabled: 55% opacity and a not-allowed cursor. Every button has a focus ring. |
| Field | `.field` | Label above the control, optional `.field__hint`, then `.field__error` below in the danger colour, starting with "Error:" for screen readers. Inputs are 44 px tall, with a `--border-strong` 1 px border. Invalid (`aria-invalid="true"`): danger border. Focus: 3 px accent ring (`outline`). |
| Banner | `.banner` | `.banner--error` (`role="alert"`), `.banner--success` and `.banner--info` (`role="status"`). Left 4 px colour bar, tinted background. |
| Table | `.table-wrap > table.table` | Scrolls sideways inside its wrapper on narrow screens. Sunken header row. Row hover tint. Caption hidden visually only if a heading already names it. |
| Badge | `.badge .badge--open` and similar | Uppercase `--text-xs`, `--radius-sm`, tinted background. |
| Details list | `.details` | Two-column definition list (label muted, value strong); stacks below 720 px. |
| Hero | `.hero` | Home only: large display title, aurora underline accent, lead text, actions row. |
| Empty and loading | `.empty`, `.loading` | A muted sentence in a dashed-border box; loading uses `role="status"`. |

## Accessibility checklist for every new view

- One h1 per view, using the exact P38 screen name. h2 for sections.
- Every input has a visible `<label>`. Hints and errors are linked with `aria-describedby`.
- Errors explain what to fix; the server's reason is shown as is.
- Focus order follows the visual order; the focus ring is never removed.
- Results and counts that change live sit inside `aria-live="polite"`.
- Test at 390 px and 1280 px wide, with keyboard only.
