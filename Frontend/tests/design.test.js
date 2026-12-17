import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Reads the colour tokens straight from styles.css and checks WCAG 2 contrast ratios,
// so a colour change that breaks readability fails the build checks (DESIGN.md rule 3).
// Path built without the new URL(..., import.meta.url) pattern, which Vite treats as an asset import.
const testsDir = path.dirname(fileURLToPath(import.meta.url))
const css = fs.readFileSync(path.join(testsDir, '..', 'src', 'styles.css'), 'utf8')
const root = css.match(/:root\s*{([\s\S]*?)\n}/)[1]
const tokens = Object.fromEntries(
  [...root.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(([, name, value]) => [name, value]),
)

function luminance(hex) {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrast(foreground, background) {
  const [a, b] = [luminance(foreground), luminance(background)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}

const color = (name) => {
  if (name === 'white') return '#FFFFFF'
  if (!tokens[name]) throw new Error(`Unknown token --${name}`)
  return tokens[name]
}

// Normal-size text pairs used by the components (4.5:1).
const textPairs = [
  ['text', 'page'], ['text', 'surface'], ['text', 'surface-sunken'],
  ['ink', 'page'], ['ink', 'surface'], ['ink', 'accent-soft'],
  ['muted', 'page'], ['muted', 'surface'], ['muted', 'surface-sunken'],
  ['accent-text', 'page'], ['accent-text', 'surface'], ['accent-text', 'accent-soft'],
  ['surface', 'accent'], ['surface', 'accent-hover'],
  ['surface', 'ink'], ['surface', 'ink-raised'], ['ink-soft', 'ink'], ['ink-soft', 'ink-raised'],
  ['ink-muted', 'ink'], ['ink-muted', 'ink-raised'], ['accent-bright', 'ink'], ['accent-bright', 'ink-raised'],
  ['danger', 'surface'], ['danger', 'danger-soft'],
  ['success', 'success-soft'], ['warning', 'warning-soft'],
  ['neutral', 'neutral-soft'], ['draft', 'draft-soft'],
]

// Component outlines and focus indicators (3:1).
const uiPairs = [
  ['border-strong', 'surface'], ['border-strong', 'page'], ['accent', 'surface'], ['accent', 'page'],
  ['danger', 'surface'], ['accent-bright', 'ink'], ['accent-bright', 'ink-raised'],
]

describe('design tokens', () => {
  it('defines every colour token named in DESIGN.md', () => {
    for (const name of ['ink', 'ink-raised', 'ink-soft', 'ink-muted', 'accent-text', 'accent-bright', 'page', 'surface', 'surface-sunken', 'border', 'border-strong', 'text',
      'muted', 'accent', 'accent-hover', 'accent-soft', 'danger', 'danger-soft', 'success', 'success-soft',
      'warning', 'warning-soft', 'neutral', 'neutral-soft', 'draft', 'draft-soft']) {
      expect(tokens[name], name).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it.each(textPairs)('text --%s on --%s meets 4.5:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(uiPairs)('outline --%s on --%s meets 3:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(3)
  })

  it('removes motion when the user prefers reduced motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: none !important/)
  })
})
