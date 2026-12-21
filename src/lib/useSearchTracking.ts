import { useEffect } from "react"

import { trackThrottled } from "./analytics"

/** Sends search_used (count only) after typing settles, at most once per 10 s. */
export function useSearchTracking(searchTerm: string | undefined, resultCount: number) {
  useEffect(() => {
    if (!searchTerm || !searchTerm.trim()) return
    const timer = setTimeout(() => {
      trackThrottled("search_used", 10_000, "search_used", {
        result_count: resultCount
      })
    }, 1000)
    return () => clearTimeout(timer)
  }, [searchTerm, resultCount])
}
