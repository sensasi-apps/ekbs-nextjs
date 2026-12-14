import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Formik } from 'formik'
import { expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'
import ProductSaleForm, {
    EMPTY_FORM_DATA,
} from '@/components/pages/farm-input-product-sales/Form'
import Page from './page'

test('Page renders without crashing', () => {
    render(<Page />)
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
