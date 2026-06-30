/// <reference types="vite/client" />

import type { EchoDeckApi } from './types'

declare global {
  interface Window {
    echodeck?: EchoDeckApi
  }
}

export {}
