import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { FableReading, Limit, Reading } from '../types'

// The weekly limit and, beside it on the left, the 5-hour limit, each with how
// it compares with the time that has passed, above the message box. The 5-hour
// one can be switched off. Fable's own weekly limit can be opened as a second
// bar under the weekly one. Ported from Extension/widget.js and widget.css.

const reading = atom({ plugin: 'ui-plus', key: 'reading' } as const, null)
const isMinimized = atom({ plugin: 'ui-plus', key: 'isMinimized' } as const, false)
const showsFiveHour = atom({ plugin: 'ui-plus', key: 'showsFiveHour' } as const, true)
const fable = atom({ plugin: 'ui-plus', key: 'fable' } as const, null)
const showsFable = atom({ plugin: 'ui-plus', key: 'showsFable' } as const, false)

const HOUR = 3_600_000
const WINDOWS = {
  five_hour: { label: '5h', length: 5 * HOUR, name: '5-hour limit' },
  seven_day: { label: 'Week', length: 7 * 24 * HOUR, name: 'Weekly limit' },
  fable: { label: 'Fable', length: 7 * 24 * HOUR, name: 'Fable weekly limit' },
} as const
type Kind = keyof typeof WINDOWS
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

function limitView(limits: Limit[], kind: Kind, now: number) {
  const window = WINDOWS[kind]
  const limit = limits.find(one => one.kind === kind)
  if (!limit) return null
  const reset = limit.resetsAt ? Date.parse(limit.resetsAt) : undefined
  // A reading from before the reset says nothing about the new window. A new
  // 5-hour window only starts with the next message, so until then it is empty.
  const isOver = reset !== undefined && reset <= now
  if (isOver && kind !== 'five_hour') return null

  const used = isOver ? 0 : Math.floor(clamp(limit.percentUsed))
  const elapsed = reset === undefined || isOver ? undefined : clamp(100 - ((reset - now) / window.length) * 100)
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
    kind,
    used,
    title: pace ? `${window.label} · ${pace}` : window.label,
    meta: `${reset === undefined || isOver ? '' : `${resetText(reset - now)} · `}${used}%`,
    alt: `${window.name}: ${used}% used`,
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${HEIGHT}">` +
      time +
      bar(0, 100, 6, 7, 'rgba(128,128,128,.28)') +
      bar(0, used, 6, 7, near ? YELLOW : BLUE) +
      '</svg>',
  }
}

const week = (limits: Limit[], now: number) => limitView(limits, 'seven_day', now)

// The engine reports only the 5-hour and weekly windows. Per-model weekly
// limits come from the desktop app's usage tool, the figures of its usage card;
// elsewhere that tool is missing and there is no Fable bar.
const SERVER = 'ccd_session_mgmt'
const FABLE = /·\s*Fable\b/i
// Asked at most this often, by any session: the figure moves slowly.
const FABLE_EVERY_MS = 60_000

// The engine follows `$` only into functions declared at the top of a file.
async function refreshFable($: EngineInterface) {
  const now = await $.clock.now()
  const stored = (await $.store.get('fable')) as FableReading | undefined
  if (stored && now - stored.at < FABLE_EVERY_MS) {
    await update($, fable, current => (stored.at > (current?.at ?? 0) ? stored : current))
    return
  }
  try {
    const answer = await $.mcp.call(SERVER, 'get_usage', {})
    const block = answer.content[0]
    if (answer.isError || !block || block.type !== 'text') return
    const { plan } = JSON.parse(block.text) as {
      plan?: { windows?: { label?: string; percentUsed?: number; resetsAt?: string }[] }
    }
    const found = plan?.windows?.find(one => FABLE.test(one.label ?? ''))
    const fresh: FableReading = {
      limit:
        found && typeof found.percentUsed === 'number'
          ? { kind: 'fable', percentUsed: found.percentUsed, resetsAt: found.resetsAt }
          : null,
      at: now,
    }
    await update($, fable, () => fresh)
    await $.store.set('fable', fresh)
  } catch {
    // No usage tool here, as in a terminal.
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
    // On unless switched off: stored only once someone switches.
    const fiveHour = (await $.store.get('showsFiveHour')) !== false
    await update($, showsFiveHour, () => fiveHour)
    const opensFable = (await $.store.get('showsFable')) === true
    await update($, showsFable, () => opensFable)
    await refreshFable($)

    // Takes over what other sessions have seen and switched since, and moves the
    // time lines on.
    $.clock.every(60_000, async () => {
      const latest = (await $.store.get('reading')) as Reading | undefined
      await update($, reading, current => (latest && latest.at > (current?.at ?? 0) ? latest : current))
      const folded = (await $.store.get('isMinimized')) === true
      await update($, isMinimized, () => folded)
      const both = (await $.store.get('showsFiveHour')) !== false
      await update($, showsFiveHour, () => both)
      const open = (await $.store.get('showsFable')) === true
      await update($, showsFable, () => open)
      await refreshFable($)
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

    const now = await $.clock.now()
    const weekly = week(current.limits, now)
    if (!weekly) {
      return next(e)
    }
    const both = await read($, showsFiveHour)
    const session = both ? limitView(current.limits, 'five_hour', now) : null
    const fableReading = await read($, fable)
    const fableLimit = fableReading?.limit ?? null
    const hasFable = fableLimit !== null
    const opensFable = await read($, showsFable)
    const fableView = fableLimit && opensFable ? limitView([fableLimit], 'fable', now) : null

    const { Box, Text, Svg, Button } = $.ui.resolve(e)
    const shrink = async () => {
      await update($, isMinimized, () => true)
      await $.store.set('isMinimized', true)
    }
    const switchFiveHour = async () => {
      await update($, showsFiveHour, () => !both)
      await $.store.set('showsFiveHour', !both)
    }
    const switchFable = async () => {
      await update($, showsFable, () => !opensFable)
      await $.store.set('showsFable', !opensFable)
    }

    // Each limit is a column of its own: its line of text above its bars.
    const column = (view: NonNullable<ReturnType<typeof limitView>>, controls?: RenderChildren) => (
      <Box key={view.kind} flexDirection="column" width="100%" minWidth={0}>
        <Box justifyContent="space-between" width="100%">
          <Text dimColor>{view.title}</Text>
          <Box gap={1}>
            <Text dimColor>{view.meta}</Text>
            {controls}
          </Box>
        </Box>
        <Svg source={view.svg} alt={view.alt} width={ANY_WIDTH} height={HEIGHT} />
      </Box>
    )

    // "5h" switches the 5-hour limit on and off: full strength while it shows.
    // A plan without a 5-hour limit has nothing to switch.
    const hasFiveHour = current.limits.some(one => one.kind === 'five_hour')
    // "Fable" opens and closes Fable's weekly limit under the weekly one.
    const controls = [
      ...(hasFable ? [<Button key="fable" label="Fable" plain dimColor={!opensFable} onPress={switchFable} />] : []),
      ...(hasFiveHour ? [<Button key="five-hour" label="5h" plain dimColor={!both} onPress={switchFiveHour} />] : []),
      <Button key="shrink" label="–" plain dimColor onPress={shrink} />,
    ]

    return (
      <Box width="100%" gap={3}>
        {session ? (
          <Box key="five-hour-side" flexDirection="column" flexGrow={1} width="50%" minWidth={0}>
            {column(session)}
          </Box>
        ) : null}
        <Box key="week-side" flexDirection="column" flexGrow={1} width={session ? '50%' : '100%'} minWidth={0} gap="xs">
          {column(weekly, controls)}
          {fableView ? column(fableView) : null}
        </Box>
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
