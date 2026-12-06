import { type UUID } from 'crypto'
// import type MemberORM from '@/modules/clm/types/orms/member'
// modules
// import type RequisiteLandORM from '@/modules/clm/types/orms/requisite-land'
import type Address from '@/types/orms/address'
import type FarmerGroupType from '@/types/orms/farmer-group'

export default interface LandORM {
    uuid: UUID
    user_uuid: UUID
    farmer_group_uuid: UUID
    n_area_hectares: number
    rea_land_id: string
    planted_at: string
    note: string
    review_hash?: string
    address: Address

    // relationships
    farmer_group?: FarmerGroupType
    // member?: MemberORM
    // requisite_lands?: RequisiteLandORM[]
    // requisite_lands_with_default?: RequisiteLandORM[]
}
