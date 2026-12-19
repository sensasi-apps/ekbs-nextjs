import { useMemo } from 'react'
import useAuthInfo from '@/hooks/use-auth-info'
import Warehouse from './enums/warehouse'

export default function useSalesWarehouses() {
    const assigned = useAuthInfo()?.farm_input_sales_warehouses?.join(',')
    return useMemo(() => {
        const names = assigned?.split(',')
        return Object.values(Warehouse).filter(name => names?.includes(name))
    }, [assigned])
}
