import '@/test-utils/mock-setup'

import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import PayrollsEmployeesTable from './Table'

vi.mock('@/components/print-handler', () => ({ default: () => null }))

vi.mock('@/components/dialog-with-title', () => ({
    default: ({
        children,
        open,
    }: {
        children: React.ReactNode
        open: boolean
    }) => (open ? children : null),
}))

vi.mock('./DetailForm', () => ({
    default: ({ itemNames }: { itemNames?: string[] }) => (
        <output>{itemNames?.join(', ')}</output>
    ),
}))

test('suggests names from the payroll response in the detail editor', () => {
    render(
        <PayrollsEmployeesTable
            data={{
                at: '2026-02-28',
                cash_uuid: null,
                deduction_rp_cache: 0,
                earning_rp_cache: 100_000,
                final_rp_cache: 100_000,
                general_deduction_rp: 0,
                item_names: ['Tunjangan Kebun'],
                note: 'February payroll',
                processed_at: null,
                processed_by_user_uuid: null,
                short_uuid: '00000001',
                type: 'pengelola',
                users: [
                    {
                        details: [
                            {
                                amount_rp: 100_000,
                                name: 'Gaji Pokok',
                                payroll_user_detailable_id: null,
                                seq_no: 0,
                                uuid: '00000000-0000-0000-0000-000000000003',
                            },
                        ],
                        final_rp_cache: 100_000,
                        payroll_uuid: '00000000-0000-0000-0000-000000000001',
                        user_state: {
                            email: 'employee@example.test',
                            id: 1,
                            is_active: true,
                            is_agreed_tncp: true,
                            name: 'Employee',
                            nickname: 'Employee',
                            permission_names: [],
                            role_names: [],
                            role_names_id: [],
                            uuid: '00000000-0000-0000-0000-000000000004',
                        },
                        user_uuid: '00000000-0000-0000-0000-000000000004',
                        uuid: '00000000-0000-0000-0000-000000000002',
                    },
                ],
                uuid: '00000000-0000-0000-0000-000000000001',
            }}
            loading={false}
            mutate={vi.fn()}
        />,
    )
    fireEvent.click(
        within(screen.getByRole('row', { name: /Employee/ }))
            .getByTestId('SettingsIcon')
            .closest('button')!,
    )
    expect(screen.getByRole('status').textContent).toBe('Tunjangan Kebun')
}, 15_000)
