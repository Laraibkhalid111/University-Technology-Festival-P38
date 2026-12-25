import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
// Inter Tight sets headings and text; Geist Mono sets labels, codes and times.
import '@fontsource-variable/inter-tight/index.css'
import '@fontsource-variable/geist-mono/index.css'
import './tailwind.css'
import './styles.css'
import './premium.css'
import './studio.css'
import { router } from './router.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
