import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit, Reading } from '../types'

// The weekly limit and how it compares with the time that has passed, above the
// message box. Ported from Extension/widget.js and widget.css.

const reading = atom({ plugin: 'ui-plus', key: 'reading' } as const, null)
const isMinimized = atom({ plugin: 'ui-plus', key: 'isMinimized' } as const, false)

const WEEK = 7 * 24 * 3_600_000
const ON_PACE_POINTS = 3
// UI+ takes Claude's own warning state for this; a mod is not told it.
const NEAR_LIMIT = 90
// Wider than any band, so the surface cuts it down to the band's own width.
const ANY_WIDTH = 4000
const HEIGHT = 13

const GREY = '#8a8a8a'
const GREEN = '#3fa66b'
const ORANGE = '#e0913a'
const RED = '#e5484d'
const BLUE = '#2a78d6'
const YELLOW = '#d9a521'

const clamp = (value: number) => Math.min(100, Math.max(0, value))

const resetText = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days > 0) return `${days}d ${hours}h`

  return hours > 0 ? `${hours} hr ${minutes % 60} min` : `${minutes} min`
}

// Positions are percentages, so the bars follow any width without a viewBox.
const bar = (from: number, size: number, y: number, height: number, fill: string, radius = height / 2) =>
  size <= 0
    ? ''
    : `<rect x="${from}%" y="${y}" width="${size}%" height="${height}"${radius ? ` rx="${radius}"` : ''} fill="${fill}"/>`

function week(limits: Limit[], now: number) {
  const limit = limits.find(one => one.kind === 'seven_day')
  const reset = limit?.resetsAt ? Date.parse(limit.resetsAt) : undefined
  // A reading from before the reset says nothing about the new week.
  if (!limit || (reset !== undefined && reset <= now)) return null

  const used = Math.floor(clamp(limit.percentUsed))
  const elapsed = reset === undefined ? undefined : clamp(100 - ((reset - now) / WEEK) * 100)
  const near = used >= NEAR_LIMIT
  const delta = elapsed === undefined ? 0 : Math.round(used - elapsed)
  const isOnPace = Math.abs(delta) <= ON_PACE_POINTS
  const pace =
    elapsed === undefined ? undefined : isOnPace ? 'On pace' : delta > 0 ? `${delta}% over pace` : `${-delta}% under pace`

  let time = bar(0, 100, 0, 4, 'rgba(128,128,128,.18)')
  if (elapsed !== undefined) {
    const shared = Math.min(used, elapsed)
    const end = Math.max(used, elapsed)
    const ahead = used > elapsed ? (near ? RED : ORANGE) : GREEN
    // Square parts cut out of one round line, so they meet in a straight edge.
    time +=
      `<clipPath id="time"><rect width="${end}%" height="4" rx="2"/></clipPath><g clip-path="url(#time)">` +
      bar(shared, end - shared, 0, 4, ahead, 0) +
      bar(0, shared, 0, 4, GREY, 0) +
      '</g>'
  }

  return {
    used,
    pace,
    meta: `${reset === undefined ? '' : `${resetText(reset - now)} · `}${used}%`,
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${HEIGHT}">` +
      time +
      bar(0, 100, 6, 7, 'rgba(128,128,128,.28)') +
      bar(0, used, 6, 7, near ? YELLOW : BLUE) +
      '</svg>',
  }
}

export function registerPacer(on: Parameters<Register>[0]) {
  // A new session has no figures until its first response, so the last reading
  // of any session is kept and shown until then.
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const { rateLimits } = await $.session.usage()
    const stored = (await $.store.get('reading')) as Reading | undefined
    const now = await $.clock.now()
    await update($, reading, () =>
      rateLimits.length > 0 ? { limits: rateLimits, at: now } : (stored ?? null),
    )
    const minimized = (await $.store.get('isMinimized')) === true
    await update($, isMinimized, () => minimized)

    // Takes over what other sessions have seen since, and moves the time line on.
    $.clock.every(60_000, async () => {
      const latest = (await $.store.get('reading')) as Reading | undefined
      await update($, reading, current => (latest && latest.at > (current?.at ?? 0) ? latest : current))
      const folded = (await $.store.get('isMinimized')) === true
      await update($, isMinimized, () => folded)
      $.ui.invalidate('ui.render')
    })

    return result
  })

  on('session.measure', async ($, e, next) => {
    if (e.rateLimits.length > 0) {
      const fresh = { limits: e.rateLimits, at: await $.clock.now() }
      await update($, reading, () => fresh)
      await $.store.set('reading', fresh)
    }

    return next(e)
  })

  // A click on the chip beside the message box opens the pacer again.
  on('ui.message', async ($, e, next) => {
    if (e.data === 'toggle') {
      await update($, isMinimized, () => false)
      await $.store.set('isMinimized', false)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, reading)
    const minimized = await read($, isMinimized)
    if (e.surface !== 'desktop' || e.props.hasSurvey || current === null || minimized) {
      return next(e)
    }

    const view = week(current.limits, await $.clock.now())
    if (!view) {
      return next(e)
    }

    const { Box, Text, Svg, Button } = $.ui.resolve(e)
    const shrink = async () => {
      await update($, isMinimized, () => true)
      await $.store.set('isMinimized', true)
    }

    return (
      <Box flexDirection="column" width="100%">
        <Box justifyContent="space-between" width="100%">
          <Text dimColor>{view.pace ? `Week · ${view.pace}` : 'Week'}</Text>
          <Box gap={1}>
            <Text dimColor>{view.meta}</Text>
            <Button key="shrink" label="–" plain dimColor onPress={shrink} />
          </Box>
        </Box>
        <Svg source={view.svg} alt={`Weekly limit: ${view.used}% used`} width={ANY_WIDTH} height={HEIGHT} />
      </Box>
    )
  })

  // Minimized, only a quiet name is left, to the right of the message box.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const current = await read($, reading)
    const minimized = await read($, isMinimized)
    if (e.surface !== 'desktop' || current === null || !minimized) {
      return next(e)
    }

    const label = '● UI+'
    if (!week(current.limits, await $.clock.now()) || e.props.maxColumns < label.length) {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)

    return (
      <Box>
        <Client key="grow" module="./chip.tsx" props={{ label }} />
      </Box>
    )
  })
}
