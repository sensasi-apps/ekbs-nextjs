import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react'
import { Formik } from 'formik'
import { afterEach, expect, test, vi } from 'vitest'
import '@/test-utils/mock-setup'
import PayrollEmployeeDetailsForm, { type FormikValues } from './DetailForm'

afterEach(cleanup)

test.each([
    'SPP',
    'Bonus panen',
])('submits the payroll item name %s', async name => {
    const onSubmit = vi.fn()

    render(
        <Formik<FormikValues>
            initialStatus={{ user_state: { name: 'Employee' } }}
            initialValues={{
                details: [
                    {
                        amount_rp: 0,
                        name: 'Rincian 1',
                        payroll_user_detailable_id: null,
                        seq_no: 0,
                        uuid: '00000000-0000-0000-0000-000000000001',
                    },
                ],
            }}
            onSubmit={onSubmit}>
            {formikProps => (
                <PayrollEmployeeDetailsForm
                    {...formikProps}
                    handleDelete={vi.fn()}
                    isDeleting={false}
                    itemNames={['SPP']}
                />
            )}
        </Formik>,
    )

    const input = screen.getByRole('combobox')
    if (name === 'SPP') {
        fireEvent.mouseDown(input)
        fireEvent.click(screen.getByRole('option', { name }))
    } else {
        fireEvent.change(input, { target: { value: name } })
        fireEvent.blur(input)
    }
    fireEvent.submit(document.getElementById('employee-details-form')!)

    await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(
            {
                details: [
                    expect.objectContaining({
                        name,
                    }),
                ],
            },
            expect.any(Object),
        )
    })
}, 10_000)

test('allows removing an installment deduction from payroll details', async () => {
    render(
        <Formik<FormikValues>
            initialStatus={{ user_state: { name: 'Employee' } }}
            initialValues={{
                details: [
                    {
                        amount_rp: 100_000,
                        name: 'Gaji Pokok',
                        payroll_user_detailable_id: null,
                        seq_no: 0,
                        uuid: '00000000-0000-0000-0000-000000000001',
                    },
                    {
                        amount_rp: -10_000,
                        name: 'Installment',
                        payroll_user_detailable_id:
                            '00000000-0000-0000-0000-000000000003',
                        payroll_user_detailable_type:
                            'App\\Models\\Installment',
                        seq_no: 1,
                        uuid: '00000000-0000-0000-0000-000000000002',
                    },
                ],
            }}
            onSubmit={vi.fn()}>
            {formikProps => (
                <>
                    <output data-testid="details-count">
                        {formikProps.values.details?.length}
                    </output>
                    <PayrollEmployeeDetailsForm
                        {...formikProps}
                        handleDelete={vi.fn()}
                        isDeleting={false}
                    />
                </>
            )}
        </Formik>,
    )

    fireEvent.click(
        screen.getByRole('button', {
            name: 'Hapus angsuran dari penggajian',
        }),
    )

    await waitFor(() => {
        expect(screen.getByTestId('details-count').textContent).toBe('1')
    })
}, 10_000)
