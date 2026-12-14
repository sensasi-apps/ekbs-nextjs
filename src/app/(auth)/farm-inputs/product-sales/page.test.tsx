import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react'
import { Formik } from 'formik'
import { SWRConfig } from 'swr'
import { afterEach, expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'
import ProductSaleForm, {
    EMPTY_FORM_DATA,
} from '@/components/pages/farm-input-product-sales/Form'
import CreditorCard from '@/components/pages/user-loans/creditor-card'
import axios from '@/lib/axios'
import Warehouse from '@/modules/farm-inputs/enums/warehouse'
import handle422 from '@/utils/handle-422'

import Page from './page'

const { fieldCommitted } = vi.hoisted(() => ({ fieldCommitted: vi.fn() }))
vi.mock('@/components/numeric-format', async importOriginal => {
    const { default: NumericFormat } =
        await importOriginal<typeof import('@/components/numeric-format')>()
    const { Profiler } = await import('react')
    return {
        default: (props: React.ComponentProps<typeof NumericFormat>) => (
            <Profiler
                id={props.label === 'Harga' ? `price-${props.value}` : 'other'}
                onRender={fieldCommitted}>
                <NumericFormat {...props} />
            </Profiler>
        ),
    }
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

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
            component={ProductSaleForm}
            initialValues={{
                ...EMPTY_FORM_DATA,
                n_term: 1,
                payment_method: 'installment',
                product_sale_details: [
                    {
                        product: null,
                        product_id: 1,
                        qty: 2,
                        rowKey: 1,
                        rp_per_unit: 6000,
                    },
                ],
            }}
            onSubmit={submit}
        />,
    )

    expect(screen.getByRole('radio', { name: 'Angsuran' })).toHaveProperty(
        'checked',
        true,
    )
    expect(screen.getByText('bulan')).toBeTruthy()
    expect(screen.queryByLabelText(/Satuan Waktu/)).toBeNull()
    expect(screen.getByText('Rp 12.480')).toBeTruthy()
    const rate = screen.getByLabelText<HTMLInputElement>(/Jasa/)
    expect(rate.value).toBe('4')
    fireEvent.change(rate, { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText(/Jangka Waktu/), {
        target: { value: '3' },
    })
    await screen.findByText('Rp 12.720')
    const form = rate.closest('form')
    if (!form) throw new Error('Missing sale form')
    fireEvent.submit(form)
    await waitFor(() =>
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({
                interest_percent: 2,
                n_term: 3,
                n_term_unit: 'bulan',
            }),
            expect.anything(),
        ),
    )
})

test('keeps item controls, buyer requirements and cash rounding', async () => {
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            component={ProductSaleForm}
            initialValues={{
                ...EMPTY_FORM_DATA,
                product_sale_details: [
                    {
                        product: null,
                        product_id: 1,
                        qty: 2,
                        rowKey: 1,
                        rp_per_unit: 6100,
                    },
                ],
            }}
            onSubmit={vi.fn()}
        />,
    )
    expect(screen.getByRole('radio', { name: 'Angsuran' })).toHaveProperty(
        'disabled',
        true,
    )
    expect(screen.getByRole('radio', { name: 'Wallet' })).toHaveProperty(
        'disabled',
        true,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Tambah barang' }))
    await screen.findByRole('button', { name: 'Hapus barang 2' })
    fireEvent.click(screen.getByRole('button', { name: 'Hapus barang 2' }))
    await waitFor(() =>
        expect(
            screen.queryByRole('button', { name: 'Hapus barang 2' }),
        ).toBeNull(),
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Tunai' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bulatkan ke ribuan' }))
    await screen.findByText('Rp 13.000')
})

test('shows the original weekly term on a read-only sale', () => {
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            component={ProductSaleForm}
            initialStatus={{ is_paid: true, uuid: 'existing-sale' }}
            initialValues={{
                ...EMPTY_FORM_DATA,
                interest_percent: 2,
                n_term: 3,
                n_term_unit: 'minggu',
                payment_method: 'installment',
            }}
            onSubmit={vi.fn()}
        />,
    )
    expect(screen.getByText('minggu')).toBeTruthy()
    expect(screen.getByLabelText(/Jangka Waktu/)).toHaveProperty(
        'disabled',
        true,
    )
    expect(screen.getByLabelText(/Jasa/)).toHaveProperty('value', '2')
})

test.each([
    true,
    false,
])('fills Harga for both selection orders (warehouse first: %s)', async warehouseFirst => {
    const product = {
        id: 1,
        name: 'NITREA',
        unit: 'kg',
        warehouses: [
            { default_sell_price: 12500, warehouse: Warehouse.MUAI },
            { default_sell_price: 14000, warehouse: Warehouse.PULAU_PINANG },
        ],
    }
    vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: [product] } })
    const submit = vi.fn()
    render(
        <SWRConfig value={{ provider: () => new Map() }}>
            <Formik<typeof EMPTY_FORM_DATA>
                component={ProductSaleForm}
                initialValues={EMPTY_FORM_DATA}
                onSubmit={submit}
            />
        </SWRConfig>,
    )
    const muai = screen.getByRole('button', { name: /muai/i })
    if (warehouseFirst) fireEvent.click(muai)
    fireEvent.change(
        await screen.findByRole('combobox', { name: /Nama Barang/ }),
        { target: { value: 'NITREA' } },
    )
    fireEvent.click(await screen.findByRole('option', { name: /NITREA/ }))
    if (!warehouseFirst) fireEvent.click(muai)
    const price = screen.getByLabelText<HTMLInputElement>(/Harga/)
    expect(price.value).toBe('12.500')
    fireEvent.change(screen.getByLabelText(/Jumlah/), {
        target: { value: '2' },
    })
    fireEvent.click(screen.getByRole('button', { name: /pulau pinang/i }))
    expect(price.value).toBe('14.000')
    fireEvent.change(price, { target: { value: '15000' } })
    expect(screen.getAllByText('Rp 30.000')).toHaveLength(2)
    if (!price.form) throw new Error('Missing sale form')
    fireEvent.submit(price.form)
    await waitFor(() =>
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({
                product_sale_details: [
                    expect.objectContaining({
                        product_id: 1,
                        qty: 2,
                        rp_per_unit: 15000,
                    }),
                ],
                warehouse: Warehouse.PULAU_PINANG,
            }),
            expect.anything(),
        ),
    )
})

test('keeps item inputs mounted when clearing a product and deleting a blank row', async () => {
    const product = { id: 1, name: 'NITREA', unit: 'kg', warehouses: [] }
    vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: [product] } })
    const errors = vi.spyOn(console, 'error')
    render(
        <SWRConfig value={{ provider: () => new Map() }}>
            <Formik<typeof EMPTY_FORM_DATA>
                component={ProductSaleForm}
                initialValues={EMPTY_FORM_DATA}
                onSubmit={vi.fn()}
            />
        </SWRConfig>,
    )
    const first = await screen.findByRole('combobox', { name: /Nama Barang/ })
    fireEvent.change(first, { target: { value: 'NITREA' } })
    fireEvent.click(await screen.findByRole('option', { name: /NITREA/ }))
    const add = screen.getByRole('button', { name: 'Tambah barang' })
    fireEvent.click(add)
    fireEvent.click(add)
    const inputs = screen.getAllByLabelText(/Nama Barang/)
    expect(inputs[0]).toBe(first)
    fireEvent.change(first, { target: { value: '' } })
    expect(screen.getAllByLabelText(/Nama Barang/)[0]).toBe(first)
    fireEvent.click(screen.getByRole('button', { name: 'Hapus barang 2' }))
    expect(screen.getAllByLabelText(/Nama Barang/)[1]).toBe(inputs[2])
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(
        /unique .*key|same key/i,
    )
})

test('returns to the sale after a 422 and allows a corrected submission', async () => {
    const post = vi
        .spyOn(axios, 'post')
        .mockRejectedValueOnce({
            response: {
                data: { errors: { note: 'Catatan tidak valid' } },
                status: 422,
            },
        })
        .mockResolvedValueOnce({})
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            component={ProductSaleForm}
            initialValues={EMPTY_FORM_DATA}
            onSubmit={(values, { setErrors }) =>
                axios
                    .post('farm-inputs/product-sales', values)
                    .catch(error => handle422(error, setErrors))
            }
        />,
    )
    const note = screen.getByLabelText<HTMLTextAreaElement>(/Catatan/)
    if (!note.form) throw new Error('Missing sale form')
    note.form.noValidate = true
    const save = screen.getByText('Simpan')
    fireEvent.change(note, { target: { value: 'salah' } })
    await waitFor(() => expect(save).toHaveProperty('disabled', false))
    fireEvent.click(save)
    fireEvent.click(await screen.findByText('Yakin'))
    await screen.findByText('note: Catatan tidak valid')
    await waitFor(() =>
        expect(screen.queryByText('Konfirmasi Perubahan')).toBeNull(),
    )
    expect(note.value).toBe('salah')
    fireEvent.change(note, { target: { value: 'benar' } })
    await waitFor(() =>
        expect(screen.queryByText('note: Catatan tidak valid')).toBeNull(),
    )
    fireEvent.click(save)
    fireEvent.click(await screen.findByText('Yakin'))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
    expect(post).toHaveBeenLastCalledWith(
        'farm-inputs/product-sales',
        expect.objectContaining({ note: 'benar' }),
    )
})

test('editing quantity updates totals without rendering other rows', async () => {
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            component={ProductSaleForm}
            initialValues={{
                ...EMPTY_FORM_DATA,
                product_sale_details: [
                    {
                        product: null,
                        product_id: 1,
                        qty: 1,
                        rowKey: 1,
                        rp_per_unit: 5000,
                    },
                    {
                        product: null,
                        product_id: 2,
                        qty: 1,
                        rowKey: 2,
                        rp_per_unit: 7000,
                    },
                ],
            }}
            onSubmit={vi.fn()}
        />,
    )
    const quantity = screen.getAllByLabelText(/Jumlah/)[0]
    expect(fieldCommitted).toHaveBeenCalledWith(
        'price-7000',
        ...Array(5).fill(expect.anything()),
    )
    fieldCommitted.mockClear()
    fireEvent.change(quantity, { target: { value: '3' } })
    await screen.findByText('Rp 22.000')
    expect(screen.getByText('Rp 15.000')).toBeTruthy()
    expect(fieldCommitted.mock.calls.map(([id]) => id)).not.toContain(
        'price-7000',
    )
})

test('clears Wallet only when the total exceeds the balance', async () => {
    const uuid = '00000000-0000-4000-8000-000000000003'
    render(
        <SWRConfig
            value={{
                fallback: {
                    [`/wallets/user/${uuid}`]: { balance: 100000 },
                },
                provider: () => new Map(),
            }}>
            <Formik<typeof EMPTY_FORM_DATA>
                component={ProductSaleForm}
                initialStatus={{ buyer_user: { id: 3, name: 'Budi', uuid } }}
                initialValues={{
                    ...EMPTY_FORM_DATA,
                    product_sale_details: [
                        {
                            product: null,
                            product_id: 1,
                            qty: 1,
                            rowKey: 1,
                            rp_per_unit: 99999,
                        },
                    ],
                }}
                onSubmit={vi.fn()}
            />
        </SWRConfig>,
    )
    const wallet = screen.getByRole('radio', { name: 'Wallet' })
    expect(wallet).toHaveProperty('disabled', false)
    fireEvent.click(wallet)
    expect(wallet).toHaveProperty('checked', true)
    const price = screen.getByLabelText(/Harga/)
    fireEvent.change(price, { target: { value: '100000' } })
    expect(wallet).toHaveProperty('checked', true)
    expect(wallet).toHaveProperty('disabled', false)
    fireEvent.change(price, { target: { value: '100001' } })
    expect(wallet).toHaveProperty('checked', false)
    expect(wallet).toHaveProperty('disabled', true)
})

test.each([
    ['2026-12-03', '03/12/2026', '03/01/2027'],
    ['2026-12-04', '03/01/2027', '03/02/2027'],
] as const)('previews Laravel installment dates and rounding for a sale on %s', (at, firstDue, secondDue) => {
    render(
        <Formik<typeof EMPTY_FORM_DATA>
            component={ProductSaleForm}
            initialValues={{
                ...EMPTY_FORM_DATA,
                at,
                payment_method: 'installment',
                product_sale_details: [
                    {
                        product: null,
                        product_id: 1,
                        qty: 1,
                        rowKey: 1,
                        rp_per_unit: 10001,
                    },
                ],
            }}
            onSubmit={vi.fn()}
        />,
    )
    expect(
        screen.queryByRole('table', { name: 'Simulasi angsuran' }),
    ).toBeNull()
    fireEvent.change(screen.getByLabelText(/Jangka Waktu/), {
        target: { value: '2' },
    })
    const table = within(
        screen.getByRole('table', { name: 'Simulasi angsuran' }),
    )
    expect(table.getByText(firstDue)).toBeTruthy()
    expect(table.getByText(secondDue)).toBeTruthy()
    expect(table.getAllByText('Rp 5.402')).toHaveLength(2)
    expect(screen.getByText('Rp 10.804')).toBeTruthy()
})
