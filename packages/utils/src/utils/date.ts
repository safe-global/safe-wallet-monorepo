import { tz } from '@date-fns/tz'
import {
  differenceInHours,
  differenceInMinutes,
  differenceInMonths,
  format,
  formatDistanceToNow,
  formatDuration,
  formatRelative,
  intervalToDuration,
} from 'date-fns'
import { maybePlural } from './formatters'

export const currentMinutes = (): number => Math.floor(Date.now() / (1000 * 60))

export const relativeTime = (baseTimeMin: string, resetTimeMin: string): string => {
  if (resetTimeMin === '0') {
    return 'One-time'
  }

  const baseTimeSeconds = +baseTimeMin * 60
  const resetTimeSeconds = +resetTimeMin * 60
  const nextResetTimeMilliseconds = (baseTimeSeconds + resetTimeSeconds) * 1000

  return formatRelative(nextResetTimeMilliseconds, Date.now())
}

export const formatWithSchema = (timestamp: number, schema: string): string => format(timestamp, schema)

export const formatDate = (timestamp: number): string => formatWithSchema(timestamp, 'MMM d, yyyy')

export const parseTimestamp = (value: string | null | undefined): number | null => {
  if (!value) {
    return null
  }
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

export const formatTime = (timestamp: number): string => formatWithSchema(timestamp, 'h:mm a')

export const formatDateTime = (timestamp: number): string => formatWithSchema(timestamp, 'MMM d, yyyy - h:mm:ss a')

export const formatTimeInWords = (timestamp: number): string => formatDistanceToNow(timestamp, { addSuffix: true })

// Chain time is UTC; the viewer's zone would misstate it.
export const IN_UTC = { in: tz('UTC') }

export const MS_PER_SECOND = 1_000

/** `Jun 24, 2026`, in UTC. Takes unix SECONDS. */
export const formatUtcDate = (seconds: number): string => format(seconds * MS_PER_SECOND, 'MMM d, yyyy', IN_UTC)

/** `Jun 24, 03:35 UTC`. Takes unix SECONDS. */
export const formatUtcDayTime = (seconds: number): string =>
  `${format(seconds * MS_PER_SECOND, 'MMM d, HH:mm', IN_UTC)} UTC`

/** `Jun 24, 2026 · 03:35 UTC`. Takes unix SECONDS. */
export const formatUtcDateTime = (seconds: number): string =>
  `${format(seconds * MS_PER_SECOND, 'MMM d, yyyy · HH:mm', IN_UTC)} UTC`

/** `23 hours 59 minutes`, `9 minutes`, or `less than a minute` once under a minute or past. Takes unix SECONDS. */
export const formatTimeUntil = (until: number, nowMs: number): string =>
  formatDuration(intervalToDuration({ start: nowMs, end: Math.max(nowMs, until * MS_PER_SECOND) }, IN_UTC), {
    format: ['days', 'hours', 'minutes'],
  }) || 'less than a minute'

/**
 * Short relative time for tight spaces, e.g. "5h ago", "3d ago", "11mo ago".
 * The longest value ("11mo ago") fits a 64px column at text-sm. Future times read as "Just now".
 */
export const formatShortTimeAgo = (timestamp: number, now: number = Date.now()): string => {
  const minutes = differenceInMinutes(now, timestamp)
  if (minutes < 1) {
    return 'Just now'
  }
  if (minutes < 60) {
    return `${minutes}m ago`
  }

  const hours = differenceInHours(now, timestamp)
  if (hours < 24) {
    return `${hours}h ago`
  }

  const months = differenceInMonths(now, timestamp)
  if (months < 1) {
    return `${Math.floor(hours / 24)}d ago`
  }

  // Years come from months, so the two never disagree at month end
  return months < 12 ? `${months}mo ago` : `${Math.floor(months / 12)}y ago`
}

export function getCountdown(seconds: number): { days: number; hours: number; minutes: number } {
  const MINUTE_IN_SECONDS = 60
  const HOUR_IN_SECONDS = 60 * MINUTE_IN_SECONDS
  const DAY_IN_SECONDS = 24 * HOUR_IN_SECONDS

  const days = Math.floor(seconds / DAY_IN_SECONDS)

  const remainingSeconds = seconds % DAY_IN_SECONDS
  const hours = Math.floor(remainingSeconds / HOUR_IN_SECONDS)
  const minutes = Math.floor((remainingSeconds % HOUR_IN_SECONDS) / MINUTE_IN_SECONDS)

  return { days, hours, minutes }
}

export function getPeriod(seconds: number): string | undefined {
  const { days, hours, minutes } = getCountdown(seconds)

  if (days > 0) {
    return `${days} day${maybePlural(days)}`
  }

  if (hours > 0) {
    return `${hours} hour${maybePlural(hours)}`
  }

  if (minutes > 0) {
    return `${minutes} minute${maybePlural(minutes)}`
  }
}

export function getDetailedPeriod(seconds: number): string {
  const { days, hours, minutes } = getCountdown(seconds)
  const units: Array<[number, string]> = [
    [days, 'day'],
    [hours, 'hour'],
    [minutes, 'minute'],
    [seconds % 60, 'second'],
  ]

  return units
    .filter(([amount]) => amount > 0)
    .map(([amount, unit]) => `${amount} ${unit}${maybePlural(amount)}`)
    .join(', ')
}
