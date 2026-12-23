import { format, stripVTControlCharacters } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Diagnostic } from 'nostics'

import { logger } from '../src/logger.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('diagnostic reporters', () => {
  it('print through the logger rather than `console` outside tests', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
    const consoleWarn = vi.spyOn(console, 'warn')
    const { reporters } = await import('../src/diagnostics/_shared.ts')
    const diagnostic = new Diagnostic({ code: 'NUXT_B0000', why: 'Something happened.', fix: 'Fix it.' })

    reporters[0](diagnostic, {})
    reporters[0](diagnostic, { method: 'error' })

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Something happened.'))
    expect(stripVTControlCharacters(String(error.mock.calls[0]![0]))).toContain('fix: Fix it.')
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it('print the cause of a diagnostic', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const { reporters } = await import('../src/diagnostics/_shared.ts')
    // `%d` would be replaced by the cause if the text was used as a format string
    const why = 'Could not compile 100%done.mjs.'

    reporters[0](new Diagnostic({ code: 'NUXT_B0000', why, cause: new Error('boom') }), {})
    reporters[0](new Diagnostic({ code: 'NUXT_B0000', why, cause: 'a thrown string' }), {})
    reporters[0](new Diagnostic({ code: 'NUXT_B0000', why }), {})

    const [withError, withString, withoutCause] = warn.mock.calls.map(call => format(...call))
    expect(withError).toContain(why)
    expect(withError).toContain('Error: boom')
    expect(withString).toContain(why)
    expect(withString).toContain('a thrown string')
    expect(withoutCause).toContain(why)
    expect(withoutCause).not.toContain('undefined')
  })

  it('mark a diagnostic as reported', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { reporters } = await import('../src/diagnostics/_shared.ts')
    const diagnostic = new Diagnostic({ code: 'NUXT_B0000', why: 'Something happened.' })
    const reported = Symbol.for('nuxt.diagnostic.reported')

    expect((diagnostic as any)[reported]).toBeUndefined()
    reporters[0](diagnostic, {})
    expect((diagnostic as any)[reported]).toBe(true)
  })
})
