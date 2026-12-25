// The festival mark: the hero ribbon reduced to five strands.
function Logo({ size = 32 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="logo-strands" x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#8B7DFF" /><stop offset="0.55" stopColor="#C9C4FF" /><stop offset="1" stopColor="#FF80B5" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0A0D26" />
      <path d="M5 24C12 24 12 7 27 7M5 26.5C14 26.5 14.5 11 27 11M5 21.5C10 21.5 10 5 23 5M8 27.5C17 27.5 17 15 27 15M13 27.5C20 27.5 20.5 19 27 19"
        fill="none" stroke="url(#logo-strands)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export default Logo
