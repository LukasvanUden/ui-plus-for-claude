export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Reading = { limits: Limit[]; at: number }

// Fable's weekly limit, or null where the plan has none.
export type FableReading = { limit: Limit | null; at: number }

declare module 'claude-code' {
  interface PluginState {
    'ui-plus': {
      reading: Reading | null
      isMinimized: boolean
      showsFiveHour: boolean
      fable: FableReading | null
      showsFable: boolean
    }
  }
}
