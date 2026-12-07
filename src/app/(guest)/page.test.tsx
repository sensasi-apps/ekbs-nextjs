import '@/test-utils/mock-setup'

import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Page from './page'

afterEach(() => vi.unstubAllEnvs())

test('links directly to the Laravel performance report', () => {
    vi.stubEnv('NEXT_PUBLIC_V2_DOMAIN', 'https://v2.example.com')
    render(<Page />)
    expect(
        screen
            .getByRole('link', { name: 'Laporan Kinerja' })
            .getAttribute('href'),
    ).toBe('https://v2.example.com/laporan-kinerja')
})
