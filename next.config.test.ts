// @vitest-environment node
import {
    getRewrittenUrl,
    unstable_getResponseFromNextConfig,
} from 'next/experimental/testing/server'
import { afterEach, expect, test, vi } from 'vitest'
import nextConfig from './next.config'

vi.hoisted(async () => {
    const { AsyncLocalStorage } = await import('node:async_hooks')
    vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage)
})

afterEach(() => vi.unstubAllEnvs())

test.each([
    '/laporan-kinerja',
    '/performance-report',
    '/laporan-kinerja.pdf',
    '/performance-report.pdf',
    '/laporan-performa',
    '/laporan-performa.pdf',
])('does not proxy the report path %s', async source => {
    vi.stubEnv('NEXT_PUBLIC_V2_DOMAIN', 'https://v2.example.com')
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'https://api.example.com')
    const response = await unstable_getResponseFromNextConfig({
        nextConfig,
        url: `https://legacy.example.com${source}`,
    })

    expect(getRewrittenUrl(response)).toBeNull()
})
