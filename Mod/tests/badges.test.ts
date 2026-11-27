import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// Stands in for the desktop app's session tool and the engine below the mod.
function app(on: On, title: string, { refuses = false } = {}) {
  // `open` is the session the person has on screen, as the app's log says it,
  // and `front` the app macOS has in front.
  const session = {
    title,
    renames: 0,
    open: 'local_other',
    front: 'com.anthropic.claudefordesktop',
    clock: mock.clock(on, { now: Date.parse('2026-11-26T22:00:00Z') }),
  }
  on('process.run', ($, e) => {
    const stdout = e.argv.join(' ').includes('lsappinfo')
      ? `"CFBundleIdentifier"="${session.front}"\n`
      : `2026-11-26 23:00:00 [info] [CCD] LocalSessions.setFocusedSession: sessionId=${session.open}\n`

    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  mock.store(on)
  on('mcp.call', ($, e) => {
    if (e.tool === 'set_session_title') {
      session.renames += 1
      if (refuses) return { value: { content: [], isError: true } }
      session.title = (e.args as { title: string }).title
    }
    const text = JSON.stringify({ sessionId: 'local_me', title: session.title })

    return { value: { content: [{ type: 'text', text }], isError: false } }
  })
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('classic.PermissionRequest', () => ({}))
  on('tool.call', () => ({ result: {}, text: '' }))

  return session
}

const done = (reason: 'answer' | 'error') => ({
  answer: '',
  durationMs: 1,
  isAborted: false,
  turnId: 't',
  reason,
})

test('marks working, then ready', async ($, on) => {
  const session = app(on, 'Demo')

  await $.turn.start({ text: 'hi', turnId: 't' })
  expect(session.title).toBe('⚙️ Demo')

  await $.turn.complete(done('answer'))
  expect(session.title).toBe('🟢 Demo')
})

test('marks a turn that ended in an error', async ($, on) => {
  const session = app(on, '🟢 Demo')

  await $.turn.complete(done('error'))
  expect(session.title).toBe('🔴 Demo')
})

test('stays on waiting until the asked-for tool has run', async ($, on) => {
  const session = app(on, '⚙️ Demo')

  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} })
  expect(session.title).toBe('🟠 Demo')

  await $.tool.call({ tool: 'mcp__ccd_session_mgmt__get_session', session_id: 'self' })
  expect(session.title).toBe('🟠 Demo')

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(session.title).toBe('⚙️ Demo')
})

test("leaves the title alone for a subagent's turns", async ($, on) => {
  const session = app(on, 'Demo')

  await $.turn.complete({ ...done('answer'), agentId: 'a1' })
  expect(session.title).toBe('Demo')
})

test('stays working while a background agent runs after the reply', async ($, on) => {
  const session = app(on, 'Demo')
  on('agent.spawn', () => ({ model: 'm', agentId: 'a1' }))
  const spawn = { tool_use_id: 'u', prompt: 'p', description: 'd', subagentType: 'general-purpose', provider: { plugin: 'engine', tier: 'core' }, parentModel: 'm' } as const

  await $.turn.start({ text: 'hi', turnId: 't' })
  await $.agent.spawn(spawn)
  await $.turn.complete(done('answer'))
  expect(session.title).toBe('⚙️ Demo')

  await $.turn.complete({ ...done('found it'), agentId: 'a1' })
  expect(session.title).toBe('🟢 Demo')
})

test('marks working again when an agent starts after the reply', async ($, on) => {
  const session = app(on, 'Demo')
  on('agent.spawn', () => ({ model: 'm', agentId: 'a2' }))
  const spawn = { tool_use_id: 'u', prompt: 'p', description: 'd', subagentType: 'general-purpose', provider: { plugin: 'engine', tier: 'core' }, parentModel: 'm' } as const

  await $.turn.start({ text: 'hi', turnId: 't' })
  await $.turn.complete(done('answer'))
  expect(session.title).toBe('🟢 Demo')

  await $.agent.spawn(spawn)
  expect(session.title).toBe('⚙️ Demo')
})

test('gives up on a session whose rename is refused', async ($, on) => {
  const session = app(on, 'My own name', { refuses: true })

  await $.turn.start({ text: 'hi', turnId: 't' })
  await $.turn.complete(done('answer'))

  expect(session.renames).toBe(1)
})

test('takes down a working mark left over from before', async ($, on) => {
  const session = app(on, '⚙️ Demo')
  on('session.start', ($, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/tmp', isInteractive: true, surface: 'desktop' })
  expect(session.title).toBe('Demo')
})

test('adds no ready mark to a session the person is looking at', async ($, on) => {
  const session = app(on, '⚙️ Demo')
  session.open = 'local_me'

  await $.turn.complete(done('answer'))

  expect(session.title).toBe('Demo')
})

test('takes the ready mark down once the session is opened', async ($, on) => {
  const session = app(on, 'Demo')
  await $.turn.complete(done('answer'))

  await session.clock.advance(3_000)
  expect(session.title).toBe('🟢 Demo')

  session.open = 'local_me'
  await session.clock.advance(3_000)
  expect(session.title).toBe('Demo')
})

test('keeps the ready mark while another app is in front', async ($, on) => {
  const session = app(on, 'Demo')
  session.open = 'local_me'
  session.front = 'com.google.Chrome'

  await $.turn.complete(done('answer'))
  await session.clock.advance(3_000)
  expect(session.title).toBe('🟢 Demo')

  session.front = 'com.anthropic.claudefordesktop'
  await session.clock.advance(3_000)
  expect(session.title).toBe('Demo')
})

test('stops looking once Claude works again', async ($, on) => {
  const session = app(on, 'Demo')
  await $.turn.complete(done('answer'))
  await $.turn.start({ text: 'hi', turnId: 't' })

  session.open = 'local_me'
  await session.clock.advance(9_000)

  expect(session.title).toBe('⚙️ Demo')
})
