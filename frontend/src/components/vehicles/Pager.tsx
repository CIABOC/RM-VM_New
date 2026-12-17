import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Page } from '../../api/types'

/** "Showing 1–20 of 57" with previous / next buttons. */
export function Pager({ data, noun, loading, onPage }: {
  data: Page<unknown>
  noun: string
  loading?: boolean
  onPage: (page: number) => void
}) {
  if (data.totalElements === 0) return null
  const from = data.page * data.size + 1
  const to = from + data.content.length - 1
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <p className="text-muted">
        Showing <span className="font-medium text-ink">{from}–{to}</span> of{' '}
        <span className="font-medium text-ink">{data.totalElements}</span> {noun}
      </p>
      <div className="flex items-center gap-2">
        <button className="btn btn-secondary px-3 py-1.5" disabled={data.page === 0 || loading}
          onClick={() => onPage(data.page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 tabular-nums text-ink">Page {data.page + 1} of {Math.max(1, data.totalPages)}</span>
        <button className="btn btn-secondary px-3 py-1.5" disabled={data.page + 1 >= data.totalPages || loading}
          onClick={() => onPage(data.page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
