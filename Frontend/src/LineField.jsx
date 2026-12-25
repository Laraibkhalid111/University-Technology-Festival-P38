import { cn } from './cn.js'

// A field of fine lines blended between two curves, drawn as plain SVG. The seed decides the
// shape, so an event always gets the same drawing. Decorative only.
function numbers(seed) {
  let hash = 2166136261
  for (const letter of String(seed)) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  return () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507) + 0x6d2b79f5 | 0
    return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
  }
}

const TONES = ['violet', 'rose', 'amber', 'azure', 'teal']
export const toneOf = (seed) => TONES[Math.floor(numbers(seed)() * TONES.length)]

export function LineField({ seed = 'p38', lines = 30, className }) {
  const next = numbers(seed)
  const curve = (low, high) => Array.from({ length: 4 }, () => low + next() * (high - low))
  const from = curve(-60, 150)
  const to = curve(110, 330)
  const bend = 60 + next() * 90
  const d = Array.from({ length: lines }, (_, index) => {
    const t = index / (lines - 1)
    const [a, b, c, e] = from.map((y, point) => (y + (to[point] - y) * t).toFixed(1))
    return `M-10 ${a}C${(bend + t * 60).toFixed(1)} ${b} ${(400 - bend - t * 40).toFixed(1)} ${c} 410 ${e}`
  }).join('')
  return (
    <svg className={cn('line-field', className)} viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default LineField
