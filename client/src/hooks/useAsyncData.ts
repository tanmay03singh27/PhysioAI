import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '../services/api'

/** Loads data when the component mounts or `load` changes. Pass a stable function (useCallback). */
export function useAsyncData<T>(load: () => Promise<T>, errorMessage: string) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current
    setLoading(true)
    setError(null)
    try {
      const result = await load()
      if (request === latestRequest.current) setData(result) // ignore answers to outdated questions
    } catch (cause) {
      if (request === latestRequest.current) setError(getApiErrorMessage(cause, errorMessage))
    } finally {
      if (request === latestRequest.current) setLoading(false)
    }
  }, [load, errorMessage])

  useEffect(() => {
    void reload()
    return () => { latestRequest.current += 1 }
  }, [reload])

  return { data, setData, loading, error, reload }
}
