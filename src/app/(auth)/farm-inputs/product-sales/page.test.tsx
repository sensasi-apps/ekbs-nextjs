import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Formik } from 'formik'
import { SWRConfig } from 'swr'
import { expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'
import ProductSaleForm, {
    EMPTY_FORM_DATA,
} from '@/components/pages/farm-input-product-sales/Form'
import CreditorCard from '@/components/pages/user-loans/creditor-card'
import Page from './page'

test('Page renders without crashing', () => {
    render(<Page />)
})

test('hides the previous buyer’s totals while loading the next buyer', async () => {
    const uuid = '00000000-0000-4000-8000-000000000001'
    const nextUuid = '00000000-0000-4000-8000-000000000002'
    const pending = Promise.withResolvers<{
        due_rp: number
        unpaid_rp: number
    }>()
    const fetcher = vi.fn(async (url: string) =>
        url === `v2/users/${uuid}/installment-totals`
            ? { due_rp: 3000, unpaid_rp: 6000 }
            : pending.promise,
    )
    const card = (data: React.ComponentProps<typeof CreditorCard>['data']) => (
        <SWRConfig
            value={{
                fetcher,
                keepPreviousData: true,
                provider: () => new Map(),
            }}>
            <CreditorCard data={data} />
        </SWRConfig>
    )
    const { rerender } = render(card({ id: 1, name: 'Budi', uuid }))

    await screen.findByText('Rp 3.000')
    expect(screen.getByText('Rp 6.000')).toBeTruthy()
    rerender(card({ id: 2, name: 'Ani', uuid: nextUuid }))
    expect(fetcher).toHaveBeenCalledWith(
        `v2/users/${nextUuid}/installment-totals`,
    )
    expect(screen.queryByText('Rp 3.000')).toBeNull()
    expect(screen.queryByText('Rp 6.000')).toBeNull()
    pending.resolve({ due_rp: 0, unpaid_rp: 9000 })
    await screen.findByText('Rp 9.000')
    expect(screen.getByText('Rp 0')).toBeTruthy()
})

test('keeps the selected rate when the term changes immediately afterward', async () => {
    const submit = vi.fn()
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            initialValues={{
                ...EMPTY_FORM_DATA,
                n_term: 1,
                n_term_unit: 'bulan',
                payment_method: 'installment',
            }}
            onSubmit={submit}>
            {props => (
                <>
                    <ProductSaleForm {...props} />
                    <output>{props.values.n_term} bulan</output>
                </>
            )}
        </Formik>,
    )

    const rate = screen.getByLabelText<HTMLInputElement>(/Jasa/)
    expect(rate.value).toBe('4')
    fireEvent.change(rate, { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText(/Jangka Waktu/), {
        target: { value: '3' },
    })
    await screen.findByText('3 bulan')
    const form = rate.closest('form')
    if (!form) throw new Error('Missing sale form')
    fireEvent.submit(form)
    await waitFor(() =>
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({ interest_percent: 2, n_term: 3 }),
            expect.anything(),
        ),
    )
})
