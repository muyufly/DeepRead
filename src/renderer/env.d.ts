import type { DeepReadApi } from '../shared/api'

declare global {
  interface Window { deepread: DeepReadApi }
}

export {}
