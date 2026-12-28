import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** Browsers do this on page loads; a single-page app has to do it itself. */
export default function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}
