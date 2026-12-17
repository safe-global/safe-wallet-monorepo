import type { ILogger, IObservabilityProvider, ObservedError } from '../types'

const noopLogger: ILogger = {
  info: (_message: string, _context?: Record<string, unknown>) => {},

  warn: (_message: string, _context?: Record<string, unknown>) => {},

  error: (_message: string, _context?: Record<string, unknown>) => {},

  debug: (_message: string, _context?: Record<string, unknown>) => {},
}

export class NoOpProvider implements IObservabilityProvider {
  readonly name = 'NoOp'

  init(): void {}

  getLogger(): ILogger {
    return noopLogger
  }

  captureError(_error: ObservedError): void {}
}
