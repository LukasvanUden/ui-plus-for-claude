import { expect, mock, test } from 'claude-code/testing'

const HOUR = 3_600_000
const NOW = Date.parse('2026-11-26T22:00:00Z')
const BAND = {
  plugin: 'ui-plus',
  surface: 'desktop',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

// Half of both windows has passed.
const MEASURE = {
  context: { window: 200_000 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 42, resetsAt: new Date(NOW + 2.5 * HOUR).toISOString() },
    { kind: 'seven_day', percentUsed: 61, resetsAt: new Date(NOW + 84 * HOUR).toISOString() },
  ],
  changed: ['rateLimits' as const],
}

test('draws the 5-hour limit and the weekly one side by side', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure(MEASURE)

  const view = await $.ui.mount(BAND)
  const drawn = JSON.stringify(await view.drawn())

  expect(drawn).toContain('5h · 8% under pace')
  expect(drawn).toContain('2 hr 30 min · 42%')
  expect(drawn).toContain('Week · 11% over pace')
  expect(drawn).toContain('3d 12h · 61%')
  // The 5-hour limit on the left, each in half the band.
  expect(drawn.indexOf('5h · ')).toBeLessThan(drawn.indexOf('Week · '))
  expect(drawn).toContain('"width":"50%"')
  // The picture asks for more than any band has and is cut down to it, while
  // its bars are percentages of whatever width that is.
  expect(drawn).toContain('"width":4000')
  expect(drawn).toContain('width=\\"100%\\"')
  expect(drawn).toContain('width=\\"61%\\"')
})

test('switches the 5-hour limit off and on, for every session', async ($, on) => {
  mock.clock(on, { now: NOW })
  const stored = new Map<string, unknown>()
  on('store.get', ($, e) => ({ value: stored.get(e.key) }))
  on('store.set', ($, e) => {
    stored.set(e.key, e.value)

    return { value: undefined }
  })
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure(MEASURE)
  const band = await $.ui.mount(BAND)

  await band.press({ key: 'five-hour' })

  const weekly = JSON.stringify(await band.drawn())
  expect(weekly).not.toContain('42%')
  expect(weekly).toContain('Week · 11% over pace')
  expect(weekly).toContain('"width":"100%"')
  expect(stored.get('showsFiveHour')).toBe(false)

  await band.press({ key: 'five-hour' })

  expect(JSON.stringify(await band.drawn())).toContain('2 hr 30 min · 42%')
  expect(stored.get('showsFiveHour')).toBe(true)
})

test('offers no 5h switch on a plan without a 5-hour limit', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure({ ...MEASURE, rateLimits: MEASURE.rateLimits.filter(one => one.kind === 'seven_day') })

  const drawn = JSON.stringify(await (await $.ui.mount(BAND)).drawn())

  expect(drawn).toContain('Week · 11% over pace')
  expect(drawn).toContain('"width":"100%"')
  expect(drawn).not.toContain('"5h"')
  expect(drawn).not.toContain('five-hour')
})

test('shows an empty 5-hour limit once it has reset', async ($, on) => {
  mock.clock(on, { now: NOW + 3 * HOUR })
  mock.store(on)
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure(MEASURE)

  const drawn = JSON.stringify(await (await $.ui.mount(BAND)).drawn())

  expect(drawn).not.toContain('42%')
  expect(drawn).toContain('"5h"')
  expect(drawn).toContain('Week · ')
})

test('lets time and usage meet in a straight edge', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure(MEASURE)

  const drawn = JSON.stringify(await (await $.ui.mount(BAND)).drawn())

  // Only the line as a whole is round: its parts are cut out of that shape.
  expect(drawn).toContain('<clipPath id=\\"time\\"><rect width=\\"61%\\" height=\\"4\\" rx=\\"2\\"/></clipPath>')
  expect(drawn).toContain('width=\\"50%\\" height=\\"4\\" fill=\\"#8a8a8a\\"')
  expect(drawn).toContain('width=\\"11%\\" height=\\"4\\" fill=\\"#e0913a\\"')
})

// The desktop app's usage tool, with a Fable limit at 76% or without one.
function usageTool(on: Parameters<Parameters<typeof test>[1]>[1], { hasFable = true } = {}) {
  const windows = [
    { label: 'Weekly · all models', percentUsed: 61, resetsAt: new Date(NOW + 84 * HOUR).toISOString() },
    ...(hasFable ? [{ label: 'Weekly · Fable', percentUsed: 76, resetsAt: new Date(NOW + 84 * HOUR).toISOString() }] : []),
  ]
  on('mcp.call', () => ({
    value: { content: [{ type: 'text', text: JSON.stringify({ plan: { status: 'ok', windows } }) }], isError: false },
  }))
}

test('opens and closes Fable\'s weekly limit under the weekly one', async ($, on) => {
  mock.clock(on, { now: NOW })
  const stored = new Map<string, unknown>()
  on('store.get', ($, e) => ({ value: stored.get(e.key) }))
  on('store.set', ($, e) => {
    stored.set(e.key, e.value)

    return { value: undefined }
  })
  usageTool(on)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200_000 }, rateLimits: MEASURE.rateLimits, cost: { usd: 0 } } }))
  await $.session.start({ cwd: '/x', sessionId: 's', source: 'startup' })
  const band = await $.ui.mount(BAND)

  // Closed at first: only the switch shows.
  const closed = JSON.stringify(await band.drawn())
  expect(closed).toContain('"label":"Fable"')
  expect(closed).not.toContain('76%')

  await band.press({ key: 'fable' })

  const open = JSON.stringify(await band.drawn())
  expect(open).toContain('Fable · 26% over pace')
  expect(open).toContain('3d 12h · 76%')
  // Under the weekly limit, in the same column.
  expect(open.indexOf('Week · ')).toBeLessThan(open.indexOf('Fable · '))
  expect(stored.get('showsFable')).toBe(true)

  await band.press({ key: 'fable' })

  expect(JSON.stringify(await band.drawn())).not.toContain('76%')
  expect(stored.get('showsFable')).toBe(false)
})

test('offers no Fable switch on a plan without a Fable limit', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  usageTool(on, { hasFable: false })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200_000 }, rateLimits: MEASURE.rateLimits, cost: { usd: 0 } } }))
  await $.session.start({ cwd: '/x', sessionId: 's', source: 'startup' })

  const drawn = JSON.stringify(await (await $.ui.mount(BAND)).drawn())

  expect(drawn).toContain('Week · 11% over pace')
  expect(drawn).not.toContain('Fable')
})

const BESIDE = {
  plugin: 'ui-plus',
  surface: 'desktop',
  component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 0, floatColumns: 80, isWorking: false, view: {} },
} as const

const CLICK = { type: 'down', x: 0, y: 0, button: 'left' } as const

test('shrinks to a quiet "UI+" beside the message box and back', async ($, on) => {
  mock.clock(on, { now: NOW })
  // A store of the test's own, to see what the mod keeps.
  const stored = new Map<string, unknown>()
  on('store.get', ($, e) => ({ value: stored.get(e.key) }))
  on('store.set', ($, e) => {
    stored.set(e.key, e.value)

    return { value: undefined }
  })
  on('session.measure', () => ({ changed: ['rateLimits'] }))
  await $.session.measure(MEASURE)
  const band = await $.ui.mount(BAND)
  const beside = await $.ui.mount(BESIDE)
  expect(JSON.stringify(await beside.drawn())).not.toContain('UI+')

  // A plain button: the app gives it the click cursor and no box at rest.
  expect(JSON.stringify(await band.drawn())).toContain('"plain":true')
  await band.press({ key: 'shrink' })

  // Nothing stays above the message box.
  expect(JSON.stringify(await band.drawn())).not.toContain('<svg')
  expect(JSON.stringify(await band.drawn())).not.toContain('Week')
  const chip = JSON.stringify(await beside.drawn())
  // A dot, so it is found, at the text's own strength and still without a hue.
  expect(chip).toContain('● UI+')
  expect(chip).not.toContain('color')
  expect(stored.get('isMinimized')).toBe(true)

  await beside.pointer({ ...CLICK, in: 'grow' })

  expect(JSON.stringify(await band.drawn())).toContain('<svg')
  expect(JSON.stringify(await beside.drawn())).not.toContain('UI+')
})
