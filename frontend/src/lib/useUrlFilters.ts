import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * List filters kept in the address (so they survive a reload and can be bookmarked). Changing any
 * filter returns to the first page. The search box is debounced into the "q" parameter.
 */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const [searchText, setSearchText] = useState(q)

  const setFilter = useCallback(
    (key: string, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          if (key !== 'page') next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchText.trim() !== q) setFilter('q', searchText.trim())
    }, 300)
    return () => window.clearTimeout(t)
  }, [searchText, q, setFilter])

  const clear = useCallback(() => {
    setSearchText('')
    setParams(new URLSearchParams(), { replace: true })
  }, [setParams])

  return { params, q, page, searchText, setSearchText, setFilter, clear }
}
