import { useEffect, useRef } from 'react'
import { cn } from './cn.js'

// Lines Gradient: an original canvas background of thin gradient lines flowing as a ribbon.
// The owner asked for it on 2026-12-25 in place of the Aurora, inspired by Aceternity's
// paid "Lines Gradient Shader" block. No code is taken from that block; this is the one
// recorded exception to DESIGN.md's "Aceternity only" rule.
// - Decorative only: aria-hidden, ignores the pointer.
// - Sharp on 4K and Retina: the canvas is sized in device pixels.
// - Draws one still frame under prefers-reduced-motion, and pauses while the tab is hidden
//   or the hero is scrolled out of view.
const COLORS = ['#533AFD', '#7A73FF', '#A5A2FF', '#FF80B5']

export function LinesGradient({ className, lines = 26, spacing = 9, amplitude = 34, speed = 0.35 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext?.('2d')
    if (!ctx) return undefined

    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let frame = 0
    let visible = true
    let start = performance.now()

    function resize() {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw(time) {
      const t = (time / 1000) * speed
      ctx.clearRect(0, 0, width, height)
      if (!width || !height) return
      const gradient = ctx.createLinearGradient(0, 0, width, 0)
      COLORS.forEach((color, index) => gradient.addColorStop(index / (COLORS.length - 1), color))
      ctx.strokeStyle = gradient
      ctx.lineWidth = 1.1
      const mid = (lines - 1) / 2
      for (let i = 0; i < lines; i += 1) {
        ctx.globalAlpha = 0.25 + 0.6 * (1 - Math.abs(i - mid) / mid)
        ctx.beginPath()
        for (let x = -10; x <= width + 10; x += 6) {
          // The ribbon rises from bottom left to top right, pinches and widens, and waves.
          const centre = height * 0.78 - (x / width) * height * 0.5
          const pinch = 0.45 + 0.55 * Math.sin(x * 0.0035 + t * 0.8)
          const wave = amplitude * Math.sin(x * 0.005 + t + i * 0.045)
          const y = centre + (i - mid) * spacing * pinch + wave
          if (x === -10) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    function loop(time) {
      draw(time - start)
      frame = requestAnimationFrame(loop)
    }

    function run() {
      cancelAnimationFrame(frame)
      if (motion?.matches) {
        draw(0)
      } else if (visible && !document.hidden) {
        frame = requestAnimationFrame(loop)
      }
    }

    resize()
    run()

    const resizer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => { resize(); if (motion?.matches) draw(0) })
      : null
    resizer?.observe(canvas)
    const watcher = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run() })
      : null
    watcher?.observe(canvas)
    document.addEventListener('visibilitychange', run)
    motion?.addEventListener?.('change', run)

    return () => {
      cancelAnimationFrame(frame)
      resizer?.disconnect()
      watcher?.disconnect()
      document.removeEventListener('visibilitychange', run)
      motion?.removeEventListener?.('change', run)
      start = 0
    }
  }, [lines, spacing, amplitude, speed])

  return <canvas ref={canvasRef} className={cn('lines-gradient', className)} aria-hidden="true" />
}

export default LinesGradient
