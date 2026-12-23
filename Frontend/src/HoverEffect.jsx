import { useState } from 'react'
import { AnimatePresence, LazyMotion, MotionConfig, m } from 'motion/react'
import { cn } from './cn.js'

// Aceternity UI · Card Hover Effect (ui.aceternity.com/components/card-hover-effect).
// Ported to JavaScript. Changes from the original:
// - It takes any item renderer instead of fixed title, description and link cards, so the
//   existing EventCard (and its single link) is reused unchanged.
// - It renders a list (ul or ol) so the grid keeps its list semantics.
// - Keyboard focus shows the same highlight as the mouse.
// - The highlight uses the indigo accent tint and follows the reduced-motion setting.
// - It uses Motion's LazyMotion and m, so the animation code loads after the page.
const loadFeatures = () => import('./motionFeatures.js').then((module) => module.default)

export const HoverEffect = ({ items, getKey, renderItem, as = 'ul', className, ...props }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const List = as

  return (
    <LazyMotion features={loadFeatures}>
    <MotionConfig reducedMotion="user">
    <List className={cn('hover-effect', className)} {...props}>
      {items.map((item, idx) => (
        <li
          key={getKey(item)}
          className="group relative block h-full w-full"
          onMouseEnter={() => setHoveredIndex(idx)}
          onMouseLeave={() => setHoveredIndex(null)}
          onFocus={() => setHoveredIndex(idx)}
          onBlur={() => setHoveredIndex(null)}
        >
          <AnimatePresence>
            {hoveredIndex === idx && (
              <m.span
                className="hover-effect__glow absolute -inset-2 block rounded-2xl"
                layoutId="hoverBackground"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.15 } }}
                exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
              />
            )}
          </AnimatePresence>
          <div className="relative z-20 h-full">{renderItem(item, idx)}</div>
        </li>
      ))}
    </List>
    </MotionConfig>
    </LazyMotion>
  )
}

export default HoverEffect
