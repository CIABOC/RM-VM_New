import { adminApi } from '../../api/endpoints'
import type { CompanyVehicle } from '../../api/types'
import { ActiveBadge } from '../admin/adminUi'
import { ReferenceDataManager, type FormValues } from '../admin/ReferenceDataManager'

const text = (values: FormValues, key: string) => String(values[key] ?? '').trim()

/** Administrators only: the company vehicles offered in the check-in dropdown. */
export function CompanyVehiclesPage() {
  return (
    <ReferenceDataManager<CompanyVehicle>
      singular="company vehicle"
      plural="company vehicles"
      intro={<>Vehicles in the <strong>Company vehicle</strong> dropdown on the check-in screen. Any other vehicle is checked in by typing its number plate.</>}
      load={adminApi.companyVehicles.list}
      save={(id, v) => {
        const body = { registrationNumber: text(v, 'registrationNumber'), description: text(v, 'description') || null, active: Boolean(v.active) }
        return id === null ? adminApi.companyVehicles.create(body) : adminApi.companyVehicles.update(id, body)
      }}
      remove={adminApi.companyVehicles.remove}
      getId={(r) => r.id}
      getName={(r) => r.registrationNumber}
      isActive={(r) => r.active}
      searchText={(r) => `${r.registrationNumber} ${r.description ?? ''}`}
      toValues={(r) => ({ registrationNumber: r?.registrationNumber ?? '', description: r?.description ?? '', active: r?.active ?? true })}
      fields={[
        { key: 'registrationNumber', label: 'Number plate', kind: 'text', required: true, maxLength: 20, placeholder: 'e.g. WP CAB-1234' },
        { key: 'description', label: 'Description', kind: 'text', maxLength: 100, placeholder: 'e.g. Toyota KDH van (white)' },
        {
          key: 'active',
          label: 'Show in the check-in dropdown',
          kind: 'switch',
          description: 'Hidden vehicles stay on past gate records. A vehicle with gate records cannot be deleted, only hidden.',
        },
      ]}
      columns={[
        { header: 'Number plate', className: 'w-48', cell: (r) => <span className="font-mono font-semibold text-navy-900">{r.registrationNumber}</span> },
        { header: 'Description', cell: (r) => <span className="text-ink">{r.description ?? '—'}</span> },
        { header: 'Status', className: 'w-32', cell: (r) => <ActiveBadge active={r.active} activeLabel="In dropdown" inactiveLabel="Hidden" /> },
      ]}
    />
  )
}
