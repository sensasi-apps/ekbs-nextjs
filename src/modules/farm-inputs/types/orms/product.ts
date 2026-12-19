import Warehouse from '@/modules/farm-inputs/enums/warehouse'
import type { Ymd } from '@/types/date-string'

export default interface ProductORM {
    id: number
    opnames?: Partial<Record<Warehouse, string>> | null
    code?: string
    name: string
    unit: string
    category_name: string
    description?: string
    low_number: number | null
    deleted_at?: Ymd
    warehouses: {
        warehouse: Warehouse
        base_cost_rp_per_unit: number
        default_sell_price: number
        qty: number
    }[]
}
