import { Building2 } from 'lucide-react'
import type { GateEntry, GateEntryStatus } from '../../api/types'
import { cn } from '../ui'

const badgeBase = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold'

export function GateStatusBadge({ status }: { status: GateEntryStatus }) {
  return status === 'INSIDE' ? (
    <span className={cn(badgeBase, 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20')}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" /> Inside
    </span>
  ) : (
    <span className={cn(badgeBase, 'bg-slate-100 text-slate-600 ring-1 ring-slate-400/20')}>Checked out</span>
  )
}

/** "Company" for vehicles from the company list, "Other" for any other vehicle. */
export function VehicleKindBadge({ company }: { company: boolean }) {
  return company ? (
    <span className={cn(badgeBase, 'bg-gold-50 text-gold-700 ring-1 ring-gold-500/30')}>
      <Building2 className="h-3 w-3" aria-hidden="true" /> Company
    </span>
  ) : (
    <span className={cn(badgeBase, 'bg-soft-50 text-navy-700 ring-1 ring-navy-700/15')}>Other</span>
  )
}

/** Number plate with the company vehicle's description underneath. */
export function VehicleCell({ entry }: { entry: Pick<GateEntry, 'registrationNumber' | 'description'> }) {
  return (
    <>
      <span className="font-mono font-semibold text-navy-900">{entry.registrationNumber}</span>
      {entry.description && <span className="block text-xs text-muted">{entry.description}</span>}
    </>
  )
}
