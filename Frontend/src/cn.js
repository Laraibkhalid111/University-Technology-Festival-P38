import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Aceternity UI's class-name helper (its "@/lib/utils" cn).
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
