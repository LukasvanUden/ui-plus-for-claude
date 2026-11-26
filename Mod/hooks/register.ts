import type { Register } from 'claude-code'

import { registerBadges } from './badges'
import { registerPacer } from './pacer'

export const register: Register = on => {
  registerPacer(on)
  registerBadges(on)
}
