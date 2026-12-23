import { forwardRef } from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { cn } from './cn.js'

// Aceternity UI · Label (ui.aceternity.com/components/signup-form), ported to JavaScript.
// It renders a native <label>, so htmlFor associates it with its field exactly as before.
export const Label = forwardRef(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn('peer-disabled:cursor-not-allowed peer-disabled:opacity-70', className)}
    {...props}
  />
))
Label.displayName = LabelPrimitive.Root.displayName

export default Label
