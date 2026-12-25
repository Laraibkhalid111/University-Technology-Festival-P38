import { useEffect, useRef, useState } from 'react'

// Steps through a set of scenes. The timer is the CSS progress bar itself: the component calls
// next() when the bar's animation ends. So it stops by itself under reduced motion, while
// paused, and while the block is off screen.
export function useAutoplay(count) {
  const ref = useRef(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') return undefined
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.3 })
    watcher.observe(ref.current)
    return () => watcher.disconnect()
  }, [])

  return {
    ref,
    index,
    paused,
    running: seen && !paused,
    next: () => setIndex((current) => (current + 1) % count),
    select: (chosen) => { setIndex(chosen); setPaused(true) },
    toggle: () => setPaused((current) => !current),
  }
}
