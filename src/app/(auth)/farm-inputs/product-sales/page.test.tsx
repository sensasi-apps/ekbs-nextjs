import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    waitFor,
    within,
} from '@testing-library/react'
import { Formik } from 'formik'
import { SWRConfig, useSWRConfig } from 'swr'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'

import * as table from '@/components/data-table'
import ProductSaleForm, {
    EMPTY_FORM_DATA,
} from '@/components/pages/farm-input-product-sales/Form'
import CreditorCard from '@/components/pages/user-loans/creditor-card'
import { LS_KEY } from '@/hooks/use-auth-info'
import axios from '@/lib/axios'
import DatatableEndpointEnum from '@/modules/farm-inputs/enums/datatable-endpoint'
import Warehouse from '@/modules/farm-inputs/enums/warehouse'
import useSalesWarehouses from '@/modules/farm-inputs/use-sales-warehouses'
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

beforeEach(() => {
    localStorage.setItem(
        LS_KEY,
        JSON.stringify({
            farm_input_sales_warehouses: Object.values(Warehouse),
        }),
    )
})

afterEach(() => {
    localStorage.removeItem(LS_KEY)
    cleanup()
    vi.restoreAllMocks()
})

test('keeps assigned warehouses stable across unrelated renders', () => {
    localStorage.setItem(
        LS_KEY,
        JSON.stringify({ farm_input_sales_warehouses: [Warehouse.HAMBAU] }),
    )
    const { result, rerender } = renderHook(useSalesWarehouses)
    const locations = result.current
    expect(locations).toEqual([Warehouse.HAMBAU])
    rerender()
    expect(result.current).toBe(locations)
})

test('does not grant warehouse access when the session lacks assignments', () => {
    localStorage.setItem(LS_KEY, '{}')
    expect(renderHook(useSalesWarehouses).result.current).toEqual([])
})

test('read-only staff can inspect a sale without submitting it', async () => {
    localStorage.setItem(
        LS_KEY,
        JSON.stringify({
            farm_input_sales_warehouses: [],
            permission_names: ['read product sales'],
        }),
    )
    const post = vi.spyOn(axios, 'post')
    const get = vi.spyOn(axios, 'get')
    vi.spyOn(table, 'default').mockImplementation(
        ({ onRowClick, getRowDataCallback }) => {
            getRowDataCallback?.(() => ({
                at: '2026-01-05',
                product_movement: { warehouse: Warehouse.HAMBAU },
                product_movement_details: [
                    {
                        id: 10,
                        product_id: 5,
                        product_state: { name: 'Pupuk Lama', unit: 'karung' },
                        qty: -2,
                        rp_per_unit: 13000,
                    },
                ],
                short_uuid: 'SALE1',
                uuid: 'sale-1',
            }))
            return (
                <table>
                    <tbody>
                        <tr
                            onDoubleClick={event =>
                                onRowClick?.(
                                    [],
                                    { dataIndex: 0, rowIndex: 0 },
                                    event,
                                )
                            }>
                            <td>Sale</td>
                        </tr>
                    </tbody>
                </table>
            )
        },
    )
    render(<Page />)
    fireEvent.doubleClick(screen.getByText('Sale'), { detail: 2 })
    const uuid = await screen.findByDisplayValue<HTMLInputElement>('sale-1')
    expect(uuid.disabled).toBe(true)
    expect(screen.getByDisplayValue('Pupuk Lama')).toHaveProperty(
        'disabled',
        true,
    )
    expect(screen.getByText('karung')).toBeTruthy()
    expect(get.mock.calls.map(([url]) => url)).not.toContain(
        DatatableEndpointEnum.PRODUCTS,
    )
    expect(screen.getByText(/Data Penjualan Gudang hambau/i)).toBeTruthy()
    const form = uuid.form
    if (!form) throw new Error('Missing sale form')
    await act(async () => {
        fireEvent.submit(form)
    })
    expect(post).not.toHaveBeenCalled()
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

test('blocks a selected product under opname after switching warehouses', async () => {
    const submit = vi.fn()
    const product = {
        id: 1,
        name: 'NITREA',
        opnames: { [Warehouse.HAMBAU]: 'ABC1234' },
        unit: 'kg',
        warehouses: [
            { default_sell_price: 13500, warehouse: Warehouse.HAMBAU },
        ],
    }
    vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: [product] } })
    let refresh: () => Promise<unknown>
    function RefreshProducts() {
        const { mutate } = useSWRConfig()
        refresh = () =>
            mutate(
                DatatableEndpointEnum.PRODUCTS,
                [
                    {
                        ...product,
                        opnames: null,
                        warehouses: [
                            {
                                default_sell_price: 15000,
                                warehouse: Warehouse.HAMBAU,
                            },
                        ],
                    },
                ],
                false,
            )
        return null
    }
    render(
        <SWRConfig value={{ provider: () => new Map() }}>
            <RefreshProducts />
            <Formik<typeof EMPTY_FORM_DATA>
                component={ProductSaleForm}
                initialValues={EMPTY_FORM_DATA}
                onSubmit={submit}
            />
        </SWRConfig>,
    )
    fireEvent.click(screen.getByRole('button', { name: /muai/i }))
    fireEvent.change(
        await screen.findByRole('combobox', { name: /Nama Barang/ }),
        {
            target: { value: 'NITREA' },
        },
    )
    fireEvent.click(await screen.findByRole('option', { name: /NITREA/ }))
    fireEvent.click(screen.getByRole('button', { name: /hambau/i }))
    expect(screen.getByRole('alert').textContent).toContain(
        'NITREA sedang diopname #ABC1234',
    )
    const price = screen.getByLabelText<HTMLInputElement>(/Harga/)
    if (!price.form) throw new Error('Missing sale form')
    expect(fireEvent.submit(price.form)).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: /muai/i }))
    expect(screen.queryByText(/NITREA sedang diopname/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /hambau/i }))
    expect(screen.getByRole('alert')).toBeTruthy()
    fireEvent.change(price, { target: { value: '14000' } })
    await act(async () => {
        await refresh()
    })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(price.value).toBe('14.000')
    fireEvent.click(screen.getByRole('button', { name: /muai/i }))
    fireEvent.click(screen.getByRole('button', { name: /hambau/i }))
    expect(price.value).toBe('15.000')
    expect(submit).not.toHaveBeenCalled()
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
            { default_sell_price: 13500, warehouse: Warehouse.HAMBAU },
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
    fireEvent.click(screen.getByRole('button', { name: /hambau/i }))
    expect(price.value).toBe('13.500')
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

test('bounds receipt lookup and protects manual numbers across buyer changes', async () => {
    const buyers = ['Budi', 'Sari', 'Dina'].map((name, id) => ({
        id: id + 1,
        name,
        role_names_id: [],
        uuid: crypto.randomUUID(),
    }))
    type Lookup = { data: { registered: string; previous: string[] } }
    const first = Promise.withResolvers<Lookup>()
    const second = Promise.withResolvers<Lookup>()
    const get = vi.spyOn(axios, 'get').mockImplementation(url => {
        if (url.endsWith(buyers[0].uuid)) return first.promise
        if (url.endsWith(buyers[1].uuid)) return second.promise
        if (url.endsWith(buyers[2].uuid))
            return Promise.reject(new Error('timeout'))
        return Promise.resolve({ data: { data: [] } })
    })
    const submit = vi.fn()
    render(
        <SWRConfig
            value={{
                fallback: { 'data/minimal-users': buyers },
                provider: () => new Map(),
                shouldRetryOnError: false,
            }}>
            <Formik<typeof EMPTY_FORM_DATA>
                component={ProductSaleForm}
                initialValues={EMPTY_FORM_DATA}
                onSubmit={submit}
            />
        </SWRConfig>,
    )
    async function selectBuyer(name: string) {
        const input = screen.getByLabelText<HTMLInputElement>(/Pembeli/)
        fireEvent.focus(input)
        fireEvent.change(input, {
            target: { value: name },
        })
        fireEvent.click(await screen.findByText(name))
    }
    const save = screen.getByText('Simpan')
    const phone = () =>
        screen.getByLabelText<HTMLInputElement>(/Nomor WhatsApp/)
    await selectBuyer('Budi')
    expect(get).toHaveBeenCalledWith(
        '/farm-inputs/product-sales/receipt-destinations/' + buyers[0].uuid,
        { timeout: 5000 },
    )
    expect(save).toHaveProperty('disabled', true)
    const form = phone().form
    if (!form) throw new Error('Missing sale form')
    fireEvent.submit(form)
    expect(submit).not.toHaveBeenCalled()
    fireEvent.change(phone(), { target: { value: '081234567890' } })
    expect(save).toHaveProperty('disabled', false)
    await act(async () =>
        first.resolve({ data: { previous: [], registered: '628999999999' } }),
    )
    expect(phone().value).toBe('081234567890')
    await selectBuyer('Sari')
    expect(phone().value).toBe('')
    expect(save).toHaveProperty('disabled', true)
    await selectBuyer('Dina')
    await screen.findByText(/Nomor tidak dapat dimuat/)
    await waitFor(() => expect(save).toHaveProperty('disabled', false))
    await act(async () =>
        second.resolve({ data: { previous: [], registered: '628111111111' } }),
    )
    expect(phone().value).toBe('')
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
