import { cn } from './cn.js'

// Aceternity UI · Aurora Background (ui.aceternity.com/components/aurora-background).
// Ported to JavaScript. Changes from the original:
// - The outer <main> is a <div>, because the app layout already provides <main>.
// - The colour stops are Stripe-style indigo, violet and pink instead of blue.
// - The light-theme gradient is kept and dark mode is unused.
// The animation stops under prefers-reduced-motion (styles.css).
export const AuroraBackground = ({ className, children, showRadialGradient = true, ...props }) => {
  return (
    <div
      className={cn(
        'transition-bg relative flex flex-col overflow-hidden bg-white text-slate-950',
        className,
      )}
      {...props}
    >
      <div
        className="absolute inset-0 overflow-hidden"
        aria-hidden="true"
        style={{
          '--blue-500': '#533AFD',
          '--indigo-300': '#A5A2FF',
          '--blue-300': '#FF80B5',
          '--violet-200': '#C4B5FD',
          '--blue-400': '#7A73FF',
          '--black': '#000',
          '--white': '#fff',
          '--transparent': 'transparent',
        }}
      >
        <div
          className={cn(
            `aurora after:animate-aurora pointer-events-none absolute -inset-[10px] [background-image:var(--white-gradient),var(--aurora)] [background-size:300%,_200%] [background-position:50%_50%,50%_50%] opacity-70 blur-[10px] invert filter will-change-transform [--aurora:repeating-linear-gradient(100deg,var(--blue-500)_10%,var(--indigo-300)_15%,var(--blue-300)_20%,var(--violet-200)_25%,var(--blue-400)_30%)] [--dark-gradient:repeating-linear-gradient(100deg,var(--black)_0%,var(--black)_7%,var(--transparent)_10%,var(--transparent)_12%,var(--black)_16%)] [--white-gradient:repeating-linear-gradient(100deg,var(--white)_0%,var(--white)_7%,var(--transparent)_10%,var(--transparent)_12%,var(--white)_16%)] after:absolute after:inset-0 after:[background-image:var(--white-gradient),var(--aurora)] after:[background-size:200%,_100%] after:[background-attachment:fixed] after:mix-blend-difference after:content-[""]`,
            showRadialGradient &&
              `[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,var(--transparent)_70%)]`,
          )}
        />
      </div>
      {children}
    </div>
  )
}

export default AuroraBackground
