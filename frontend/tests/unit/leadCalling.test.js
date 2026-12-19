import { describe, expect, it, vi } from 'vitest'
import { leadTelephone, rememberLeadList, prepareNextLead, nextLeadRoute } from '@/composables/leadCalling'

describe('lead calling workflow', () => {
  it('uses mobile first, falls back to phone and rejects dial commands', () => {
    expect(leadTelephone({ mobile_no: '+91 (98765) 43210', phone: '123' })).toBe('tel:+919876543210')
    expect(leadTelephone({ mobile_no: 'invalid', phone: '123-456' })).toBe('tel:123456')
    expect(leadTelephone({ phone: '*21#123' })).toBe(null)
    expect(leadTelephone({})).toBe(null)
  })

  it('keeps list filters/sort and skips successors no longer accessible or converted', async () => {
    const params = { doctype: 'CRM Lead', filters: { territory: 'West', converted: 0 }, order_by: 'modified desc', view_type: 'list' }
    rememberLeadList(params, '/leads?territory=West')
    const call = vi.fn()
      .mockResolvedValueOnce({ records: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] })
      .mockResolvedValueOnce({ records: [{ name: 'C' }] })
    await prepareNextLead('A', call)
    expect(call.mock.calls[0][1]).toMatchObject(params)
    expect(await nextLeadRoute(call, (name) => ({ name: 'Lead', params: { leadId: name } }))).toMatchObject({ params: { leadId: 'C' } })
  })

  it('returns to the original list at the end without looping', async () => {
    rememberLeadList({ view_type: 'list' }, '/leads?status=Open')
    const call = vi.fn().mockResolvedValue({ records: [{ name: 'A' }] })
    await prepareNextLead('A', call)
    expect(await nextLeadRoute(call, vi.fn())).toBe('/leads?status=Open')
  })

  it('finds the next record across a pagination boundary', async () => {
    rememberLeadList({ view_type: 'list' }, '/leads')
    const records = Array.from({ length: 500 }, (_, name) => ({ name: String(name) }))
    const call = vi.fn().mockResolvedValueOnce({ records })
      .mockResolvedValueOnce({ records: [{ name: 'next' }] })
      .mockResolvedValueOnce({ records: [{ name: 'next' }] })
    await prepareNextLead('499', call)
    expect(call.mock.calls[1][1].start).toBe(500)
    expect(await nextLeadRoute(call, (name) => ({ path: name }))).toMatchObject({ path: 'next' })
  })
})
