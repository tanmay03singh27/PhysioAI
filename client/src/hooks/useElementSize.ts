import { useCallback, useRef, useState } from 'react'

/**
 * Tracks an element's size. It returns a callback ref, so it also works for an
 * element that is mounted later, unlike measuring once in an effect.
 */
export function useElementSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const observerRef = useRef<ResizeObserver | null>(null)

  const ref = useCallback((element: T | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!element) return

    const measure = () => {
      const { width, height } = element.getBoundingClientRect()
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }))
    }
    measure()
    observerRef.current = new ResizeObserver(measure)
    observerRef.current.observe(element)
  }, [])

  return { ref, size }
}
