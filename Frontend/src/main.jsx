import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import '@fontsource-variable/geist/wght.css'
// The real Geist italic, so the wordmark's italic "Festival" is not a browser-faked slant.
import '@fontsource-variable/geist/wght-italic.css'
import '@fontsource-variable/geist-mono/wght.css'
import './tailwind.css'
import './styles.css'
import { router } from './router.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
