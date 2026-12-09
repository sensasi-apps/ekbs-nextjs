import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'
import type { DataTableProps } from '@/components/data-table'
import type Product from '@/modules/farm-inputs/types/orms/product'
import Page from './page'

const { post, selected } = vi.hoisted(() => ({
    post: vi.fn(),
    selected: { deleted_at: null as Product['deleted_at'] | null },
}))

vi.mock('@/lib/axios', () => ({ default: { post } }))
vi.mock('@/hooks/use-is-auth-has-permission', () => ({
    default: () => () => true,
}))
vi.mock('@/components/data-table', async importOriginal => ({
    ...(await importOriginal<typeof import('@/components/data-table')>()),
    default: ({
        getRowDataCallback,
        mutateCallback,
        onRowClick,
    }: DataTableProps<Product>) => (
        <table>
            <tbody>
                <tr
                    onDoubleClick={event => {
                        getRowDataCallback?.(() => ({
                            category_name: 'Pupuk',
                            deleted_at: selected.deleted_at ?? undefined,
                            id: 42,
                            low_number: null,
                            name: 'NITREA HAMBAU',
                            unit: 'kg',
                            warehouses: [],
                        }))
                        mutateCallback?.(vi.fn())
                        onRowClick?.([], { dataIndex: 0, rowIndex: 0 }, event)
                    }}>
                    <td>Edit product</td>
                </tr>
            </tbody>
        </table>
    ),
}))

afterEach(cleanup)

test.each([
    null,
    '2026-01-05' as const,
])('only offers reactivation for an inactive product (%s)', async deletedAt => {
    selected.deleted_at = deletedAt
    post.mockResolvedValue({})
    render(<Page />)

    fireEvent.doubleClick(screen.getByRole('row', { name: 'Edit product' }), {
        detail: 2,
    })
    await screen.findByRole('dialog')

    if (!deletedAt) {
        expect(
            screen.queryByRole('button', { name: 'Aktifkan Kembali' }),
        ).toBeNull()
        expect(post).not.toHaveBeenCalled()
        return
    }

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan Kembali' }))
    await waitFor(() =>
        expect(post).toHaveBeenCalledExactlyOnceWith(
            'farm-inputs/products/42/restore',
        ),
    )
})
