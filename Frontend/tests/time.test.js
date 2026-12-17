import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatClock, formatDay, formatDayRange } from '../src/time.js'

const minute = (...parts) => Date.UTC(...parts) / 60000

afterEach(() => vi.useRealTimers())

describe('festival time display (Pakistan time)', () => {
  it('shows the stored clock in Pakistan time, whatever the browser zone', () => {
    expect(formatClock(minute(2027, 4, 1, 4, 0))).toEqual({ date: 'Saturday 1 May 2027', time: '09:00' })
    expect(formatClock(minute(2027, 11, 31, 19, 0))).toEqual({ date: 'Saturday 1 January 2028', time: '00:00' })
    expect(formatClock(minute(2028, 1, 29, 18, 59))).toEqual({ date: 'Tuesday 29 February 2028', time: '23:59' })
  })

  it('formats calendar days without any zone shift', () => {
    expect(formatDay('2027-05-20')).toBe('Thursday 20 May 2027')
    expect(formatDay('2028-02-29')).toBe('Tuesday 29 February 2028')
    expect(formatDay('2027-12-31')).toBe('Friday 31 December 2027')
  })

  it.each([
    [['2027-05-20', '2027-05-21', '2027-05-22'], '20–22 May 2027'],
    [['2027-04-30', '2027-05-01', '2027-05-02'], '30 April – 2 May 2027'],
    [['2028-02-28', '2028-02-29', '2028-03-01'], '28 February – 1 March 2028'],
    [['2027-12-31', '2028-01-01', '2028-01-02'], '31 December 2027 – 2 January 2028'],
  ])('summarizes %j as %s', (days, text) => {
    expect(formatDayRange(days)).toBe(text)
  })

  it('never depends on the browser clock', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2099-01-01T00:00:00Z'))
    expect(formatClock(minute(2027, 4, 1, 4, 0)).time).toBe('09:00')
    expect(formatDay('2027-05-20')).toBe('Thursday 20 May 2027')
  })
})
