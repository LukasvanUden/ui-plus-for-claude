import type { EngineInterface, Register, Timer } from 'claude-code'

import { isSeen } from './seen'

// Marks the session's title in the sidebar with what Claude is doing, through
// the desktop app's own session tool. Elsewhere that tool is missing and
// nothing happens. "Ready" stands until the person has seen the session.

const SERVER = 'ccd_session_mgmt'
const ICONS = { working: '⚙️', waiting: '🟠', ready: '🟢', error: '🔴' }
const MARK = /^(?:⚙️|🟠|🟢|🔴)\s*/u
// What cannot still be true when a session starts.
const STALE = /^(?:⚙️|🟠)/u
// A rename that takes this long is waiting for the person to approve it.
const PATIENCE_MS = 5_000
// How often a session that is ready looks whether it has been seen.
const LOOK_MS = 3_000

// `look` takes the ready mark down if the session is on screen; `start` also
// takes down what cannot still be true.
type State = keyof typeof ICONS | 'start' | 'look'

// Set once the app would not rename without asking, as it may for a title the
// person chose: asking again at every step would be worse than no mark.
let isRefused = false
// The tool a permission was asked for. Only its own run ends the waiting: the
// mod's rename calls pass the same tool.call hook while the person is asked.
let waitingFor: string | undefined
let queue = Promise.resolve()
// Runs while the title says ready.
let watcher: Timer | undefined
// Whether the main conversation is in a turn, and the agents it started that
// are still at work: a background agent keeps working after the reply ends.
let isReplying = false
const agents = new Set<string>()

function stopLooking() {
  watcher?.cancel()
  watcher = undefined
}

function keepLooking($: EngineInterface) {
  watcher ??= $.clock.every(LOOK_MS, () => mark($, 'look'))
}

// The title a state asks for, from the title as it stands.
async function titleFor($: EngineInterface, state: State, title: string, sessionId: string) {
  const base = title.replace(MARK, '')
  const isReady = title.startsWith(ICONS.ready)

  if (state === 'start' && STALE.test(title)) return base
  if (state === 'start' || state === 'look') return isReady && (await isSeen($, sessionId)) ? base : title
  if (state === 'ready' && (await isSeen($, sessionId))) return base

  return `${ICONS[state]} ${base}`
}

// The engine follows `$` only into functions declared at the top of a file.
async function rename($: EngineInterface, state: State) {
  if (isRefused) return stopLooking()
  try {
    // Read the title each time, so a rename by the person or the app stays.
    const found = await $.mcp.call(SERVER, 'get_session', { session_id: 'self' })
    const block = found.content[0]
    const { title, sessionId = '' } = JSON.parse((block && block.type === 'text' && block.text) || '{}') as {
      title?: string
      sessionId?: string
    }
    if (!title) return

    const marked = await titleFor($, state, title, sessionId)
    if (marked.startsWith(ICONS.ready)) keepLooking($)
    else stopLooking()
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
    await mark($, 'start')

    return result
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      isReplying = true
      waitingFor = undefined
      await mark($, 'working')
    }

    return next(e)
  })

  // An agent marks the session as working until it ends, after the reply too.
  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    if (!result.deny && result.agentId) {
      agents.add(result.agentId)
      if (!isReplying) await mark($, 'working')
    }

    return result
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
    if (e.agentId) {
      // The last agent still at work after the reply ends the session's work.
      if (agents.delete(e.agentId) && agents.size === 0 && !isReplying) await mark($, 'ready')
    } else {
      isReplying = false
      waitingFor = undefined
      if (e.reason === 'error') await mark($, 'error')
      else if (agents.size === 0) await mark($, 'ready')
    }

    return next(e)
  })
}
