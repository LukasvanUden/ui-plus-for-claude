import type { EngineInterface, Register } from 'claude-code'

// Marks the session's title in the sidebar with what Claude is doing, through
// the desktop app's own session tool. Elsewhere that tool is missing and
// nothing happens.

const SERVER = 'ccd_session_mgmt'
const ICONS = { working: '⚙️', waiting: '🟠', ready: '🟢', error: '🔴' }
const MARK = /^(?:⚙️|🟠|🟢|🔴)\s*/u
// What cannot still be true when a session starts.
const STALE = /^(?:⚙️|🟠)/u
// A rename that takes this long is waiting for the person to approve it.
const PATIENCE_MS = 5_000

type State = keyof typeof ICONS | 'clearStale'

// Set once the app would not rename without asking, as it may for a title the
// person chose: asking again at every step would be worse than no mark.
let isRefused = false
// The tool a permission was asked for. Only its own run ends the waiting: the
// mod's rename calls pass the same tool.call hook while the person is asked.
let waitingFor: string | undefined
let queue = Promise.resolve()

// The engine follows `$` only into functions declared at the top of a file.
async function rename($: EngineInterface, state: State) {
  if (isRefused) return
  try {
    // Read the title each time, so a rename by the person or the app stays.
    const found = await $.mcp.call(SERVER, 'get_session', { session_id: 'self' })
    const block = found.content[0]
    const { title } = JSON.parse((block && block.type === 'text' && block.text) || '{}') as { title?: string }
    if (!title) return
    if (state === 'clearStale' && !STALE.test(title)) return

    const base = title.replace(MARK, '')
    const marked = state === 'clearStale' ? base : `${ICONS[state]} ${base}`
    if (marked === title) return

    const startedAt = await $.clock.now()
    const answer = await $.mcp.call(SERVER, 'set_session_title', { session_id: 'self', title: marked })
    if (answer.isError || (await $.clock.now()) - startedAt > PATIENCE_MS) isRefused = true
  } catch {
    // No session tool here, as in a terminal.
  }
}

// One rename after the other, so a slow one cannot overtake a later state.
function mark($: EngineInterface, state: State) {
  queue = queue.then(() => rename($, state))

  return queue
}

export function registerBadges(on: Parameters<Register>[0]) {
  // The matcher takes every session: the pacer has this event's one plain hook.
  on('session.start', { cwd: /./ }, async ($, e, next) => {
    const result = await next(e)
    await mark($, 'clearStale')

    return result
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      waitingFor = undefined
      await mark($, 'working')
    }

    return next(e)
  })

  on('classic.PermissionRequest', async ($, e, next) => {
    waitingFor = e.tool_name
    await mark($, 'waiting')

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    if (e.tool === waitingFor) {
      waitingFor = undefined
      await mark($, 'working')
    }

    return result
  })

  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) {
      waitingFor = undefined
      await mark($, e.reason === 'error' ? 'error' : 'ready')
    }

    return next(e)
  })
}
