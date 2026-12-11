import { useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../api/endpoints'
import type { AdminCategory, AdminCustodyItem, AdminDepartment, AdminPerson } from '../../api/types'
import { ActiveBadge } from './adminUi'
import { ReferenceDataManager, type FieldDef, type FormValues } from './ReferenceDataManager'

const ACTIVE_FIELD: FieldDef = {
  key: 'active',
  label: 'Show on the check-in form',
  kind: 'switch',
  description: 'Inactive entries are hidden from the form but stay on past visit records.',
}

const text = (values: FormValues, key: string) => String(values[key] ?? '').trim()
const statusColumn = <T extends { active: boolean }>() => ({
  header: 'Status',
  className: 'w-32',
  cell: (row: T) => <ActiveBadge active={row.active} />,
})

// ------------------------------------------------------------------ purposes of visit

export function PurposesAdminPage() {
  return (
    <ReferenceDataManager<AdminCategory>
      singular="purpose"
      plural="purposes of visit"
      intro={<>Options in the <strong>Purpose of Visit</strong> dropdown. Mark an entry as “typed manually” (like “Other”) to make the receptionist type the purpose; such entries are listed last.</>}
      load={adminApi.categories.list}
      save={(id, v) => {
        const body = { categoryName: text(v, 'categoryName'), requiresDetails: Boolean(v.requiresDetails), active: Boolean(v.active) }
        return id === null ? adminApi.categories.create(body) : adminApi.categories.update(id, body)
      }}
      remove={adminApi.categories.remove}
      getId={(r) => r.id}
      getName={(r) => r.categoryName}
      isActive={(r) => r.active}
      searchText={(r) => r.categoryName}
      toValues={(r) => ({ categoryName: r?.categoryName ?? '', requiresDetails: r?.requiresDetails ?? false, active: r?.active ?? true })}
      fields={[
        { key: 'categoryName', label: 'Purpose of visit', kind: 'text', required: true, maxLength: 120, placeholder: 'e.g. Training / Workshop' },
        {
          key: 'requiresDetails',
          label: 'Receptionist types the purpose',
          kind: 'switch',
          description: 'For “Other”-style entries: a text box appears so the actual purpose can be typed manually.',
        },
        ACTIVE_FIELD,
      ]}
      columns={[
        {
          header: 'Purpose of visit',
          cell: (r) => (
            <span className="font-medium text-ink">
              {r.categoryName}
              {r.requiresDetails && (
                <span className="ml-2 rounded bg-gold-50 px-1.5 py-0.5 text-[11px] font-semibold text-gold-700">Typed manually</span>
              )}
            </span>
          ),
        },
        statusColumn<AdminCategory>(),
      ]}
    />
  )
}

// ------------------------------------------------------------------ departments

export function DepartmentsAdminPage() {
  return (
    <ReferenceDataManager<AdminDepartment>
      singular="department"
      plural="departments"
      intro={<>Options in the <strong>Department to Visit</strong> dropdown and the visitors list filter. Officers in the <em>Persons to Meet</em> list are grouped by department.</>}
      load={adminApi.departments.list}
      save={(id, v) => {
        const body = { departmentName: text(v, 'departmentName'), active: Boolean(v.active) }
        return id === null ? adminApi.departments.create(body) : adminApi.departments.update(id, body)
      }}
      remove={adminApi.departments.remove}
      getId={(r) => r.id}
      getName={(r) => r.departmentName}
      isActive={(r) => r.active}
      searchText={(r) => r.departmentName}
      toValues={(r) => ({ departmentName: r?.departmentName ?? '', active: r?.active ?? true })}
      fields={[
        { key: 'departmentName', label: 'Department / division name', kind: 'text', required: true, maxLength: 120, placeholder: 'e.g. Legal Division' },
        { ...ACTIVE_FIELD, description: 'Inactive departments (and their officers) are hidden from the form but stay on past visit records.' },
      ]}
      columns={[
        { header: 'Department', cell: (r) => <span className="font-medium text-ink">{r.departmentName}</span> },
        statusColumn<AdminDepartment>(),
      ]}
    />
  )
}

// ------------------------------------------------------------------ persons to meet

export function PersonsAdminPage() {
  const [departments, setDepartments] = useState<AdminDepartment[]>([])
  const [departmentFilter, setDepartmentFilter] = useState('')

  useEffect(() => {
    adminApi.departments.list().then(setDepartments).catch(() => setDepartments([]))
  }, [])

  const departmentOptions = useMemo(
    () => departments.map((d) => ({ value: String(d.id), label: d.active ? d.departmentName : `${d.departmentName} (inactive)` })),
    [departments],
  )

  // Filtering by department happens in the loader so the manager's counts follow the filter.
  const load = useMemo(
    () => async () => {
      const all = await adminApi.persons.list()
      return departmentFilter ? all.filter((p) => String(p.departmentId) === departmentFilter) : all
    },
    [departmentFilter],
  )

  return (
    <ReferenceDataManager<AdminPerson>
      singular="person"
      plural="persons to meet"
      intro={<>Officers in the <strong>Person to Meet</strong> dropdown. The check-in form lists only the officers of the department the receptionist selects.</>}
      load={load}
      save={(id, v) => {
        const body = {
          fullName: text(v, 'fullName'),
          designation: text(v, 'designation') || null,
          departmentId: Number(v.departmentId),
          active: Boolean(v.active),
        }
        return id === null ? adminApi.persons.create(body) : adminApi.persons.update(id, body)
      }}
      remove={adminApi.persons.remove}
      getId={(r) => r.id}
      getName={(r) => r.fullName}
      isActive={(r) => r.active}
      searchText={(r) => `${r.fullName} ${r.designation ?? ''} ${r.departmentName}`}
      toValues={(r) => ({
        fullName: r?.fullName ?? '',
        designation: r?.designation ?? '',
        departmentId: r ? String(r.departmentId) : departmentFilter,
        active: r?.active ?? true,
      })}
      fields={[
        { key: 'fullName', label: 'Name', kind: 'text', required: true, maxLength: 150, placeholder: 'e.g. A. B. Perera' },
        { key: 'designation', label: 'Designation', kind: 'text', maxLength: 120, placeholder: 'e.g. Deputy Director', hint: 'Optional — shown next to the name in the dropdown.' },
        { key: 'departmentId', label: 'Department', kind: 'select', required: true, options: departmentOptions },
        ACTIVE_FIELD,
      ]}
      toolbar={
        <select className="input w-auto max-w-64 py-2 text-sm" value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)} aria-label="Filter by department">
          <option value="">All departments</option>
          {departmentOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      }
      columns={[
        { header: 'Name', cell: (r) => <span className="font-medium text-ink">{r.fullName}</span> },
        { header: 'Designation', cell: (r) => r.designation ?? <span className="text-muted">—</span> },
        {
          header: 'Department',
          cell: (r) => (
            <>
              {r.departmentName}
              {!r.departmentActive && <span className="ml-2 text-xs text-amber-700">(department inactive)</span>}
            </>
          ),
        },
        statusColumn<AdminPerson>(),
      ]}
    />
  )
}

// ------------------------------------------------------------------ custody quick-add items

export function CustodyItemsAdminPage() {
  return (
    <ReferenceDataManager<AdminCustodyItem>
      singular="item"
      plural="custody items"
      intro={<>The <strong>Quick add</strong> buttons and name suggestions in the Device Custody section. Receptionists can still type any other item name.</>}
      load={adminApi.custodyItems.list}
      save={(id, v) => {
        const body = { itemName: text(v, 'itemName'), active: Boolean(v.active) }
        return id === null ? adminApi.custodyItems.create(body) : adminApi.custodyItems.update(id, body)
      }}
      remove={adminApi.custodyItems.remove}
      getId={(r) => r.id}
      getName={(r) => r.itemName}
      isActive={(r) => r.active}
      searchText={(r) => r.itemName}
      toValues={(r) => ({ itemName: r?.itemName ?? '', active: r?.active ?? true })}
      fields={[
        { key: 'itemName', label: 'Item / device name', kind: 'text', required: true, maxLength: 100, placeholder: 'e.g. Power bank' },
        { ...ACTIVE_FIELD, description: 'Inactive items are not offered as quick-add buttons.' },
      ]}
      columns={[
        { header: 'Item / device', cell: (r) => <span className="font-medium text-ink">{r.itemName}</span> },
        statusColumn<AdminCustodyItem>(),
      ]}
    />
  )
}
