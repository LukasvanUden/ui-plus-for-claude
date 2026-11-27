import type { EngineInterface } from 'claude-code'

// Whether the person is looking at a session right now. Mods are told neither
// half, so both are asked on this Mac, and nothing leaves it:
// - which session is open: the desktop app writes it to its log on each switch,
//   and only the last such line is taken out of the log;
// - whether Claude is the app in front: macOS says so.
// Elsewhere, or once either changes, the answer is no and the mark just stays.

const CLAUDE = 'com.anthropic.claudefordesktop'
const IN_FRONT = '/usr/bin/lsappinfo info -only bundleid "$(/usr/bin/lsappinfo front)"'
const LAST_SWITCH =
  '/usr/bin/grep -a "LocalSessions.setFocusedSession: sessionId=" "$HOME/Library/Logs/Claude/main.log" | /usr/bin/tail -n 1'

export async function isSeen($: EngineInterface, sessionId: string) {
  try {
    // Asked first: it is the cheaper of the two.
    const front = await $.process.run(['/bin/sh', '-c', IN_FRONT])
    if (!front.stdout.includes(`"${CLAUDE}"`)) return false

    const last = await $.process.run(['/bin/sh', '-c', LAST_SWITCH])

    return last.stdout.trim().endsWith(`sessionId=${sessionId}`)
  } catch {
    return false
  }
}
