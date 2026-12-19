// Tab-local list context: never share another user's queue or persist lead data.
let origin = null
let following = []

export function rememberLeadList(params, path) {
  origin = { params: JSON.parse(JSON.stringify(params)), path }
  following = []
}

export function leadTelephone(doc) {
  for (const value of [doc.mobile_no, doc.phone]) {
    const text = String(value || '').trim()
    if (!/^[+\d\s().-]+$/.test(text)) continue
    const number = text.replace(/[^\d+]/g, '')
    if (/^\+?\d+$/.test(number)) return `tel:${number}`
  }
  return null
}

// Resolve the successor BEFORE conversion changes modified/status/visibility.
export async function prepareNextLead(name, call) {
  following = []
  if (!origin || origin.params.view_type === 'kanban') return
  for (let start = 0; ; start += 500) {
    const { records = [] } = await call('crm.api.lists.get_list_view', {
      ...origin.params, start, page_length: 500, count_limit: 0,
    })
    const index = records.findIndex((row) => String(row.name) === String(name))
    if (index >= 0) {
      following = records.slice(index + 1).map((row) => row.name)
      if (!following.length && records.length === 500) {
        const next = await call('crm.api.lists.get_list_view', {
          ...origin.params, start: start + 500, page_length: 500, count_limit: 0,
        })
        following = (next.records || []).map((row) => row.name)
      }
      return
    }
    if (records.length < 500) return
  }
}

export async function nextLeadRoute(call, recordRoute) {
  if (following.length) {
    // Recheck access and conversion state; do not open a stale/deleted record.
    const { records = [] } = await call('crm.api.lists.get_list_view', {
      ...origin.params,
      doctype: 'CRM Lead',
      filters: { ...origin.params.filters, name: ['in', following], converted: 0 },
      fields: ['name'], page_length: 500, count_limit: 0,
    })
    const visible = new Set(records.map((row) => String(row.name)))
    const next = following.find((name) => visible.has(String(name)))
    if (next) return recordRoute(next)
  }
  return origin?.path || '/leads'
}
