import { forwardRef, useState } from 'react'
import { m, useMotionTemplate, useMotionValue } from 'motion/react'
import { cn } from './cn.js'

// Aceternity UI · Input (ui.aceternity.com/components/signup-form).
// Ported to JavaScript. Changes from the original:
// - The pointer glow uses the indigo accent.
// - The field itself keeps the app's .field input styles: border, focus ring and the
//   aria-invalid state, which the contrast checks cover.
// - It uses Motion's lightweight m component; the glow needs only motion values.
// - The ref is forwarded, so react-hook-form's register() works unchanged.
export const Input = forwardRef(({ className, type, ...props }, ref) => {
  const radius = 100
  const [visible, setVisible] = useState(false)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  function handleMouseMove({ currentTarget, clientX, clientY }) {
    const { left, top } = currentTarget.getBoundingClientRect()
    mouseX.set(clientX - left)
    mouseY.set(clientY - top)
  }

  return (
    <m.div
      style={{
        background: useMotionTemplate`
          radial-gradient(
            ${visible ? radius + 'px' : '0px'} circle at ${mouseX}px ${mouseY}px,
            #533AFD,
            transparent 80%
          )
        `,
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      className="ace-input group/input rounded-lg p-[2px] transition duration-300"
    >
      <input type={type} className={cn('w-full', className)} ref={ref} {...props} />
    </m.div>
  )
})
Input.displayName = 'Input'

export default Input
