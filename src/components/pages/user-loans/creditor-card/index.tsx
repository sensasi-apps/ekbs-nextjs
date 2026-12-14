// types

// icons
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
// materials
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Collapse from '@mui/material/Collapse'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
// vendors
import { useState } from 'react'
import useSWR from 'swr'
import type UserType from '@/modules/user/types/orms/user'
// utils
import numberToCurrency from '@/utils/number-to-currency'
// components
import TbsPerformanceChart from './tbs-performance-chart'

export default function CreditorCard({
    data: creditor,
}: {
    data: Pick<UserType, 'id' | 'uuid' | 'name'>
}) {
    const [isCollapsed, setIsCollapsed] = useState(true)

    const { data, error, isValidating } = useSWR<{
        due_rp: number
        unpaid_rp: number
    }>(`v2/users/${creditor.uuid}/installment-totals`, {
        dedupingInterval: 0,
        keepPreviousData: false,
    })

    return (
        <Card elevation={2}>
            <CardActionArea
                aria-expanded={!isCollapsed}
                onClick={() => setIsCollapsed(prev => !prev)}>
                <CardHeader
                    disableTypography
                    title={
                        <Box
                            alignItems="center"
                            display="flex"
                            justifyContent="space-between">
                            <Box display="flex" gap={1}>
                                <Typography color="GrayText" component="span">
                                    #{creditor?.id}
                                </Typography>
                                <Typography component="span">
                                    {creditor?.name}
                                </Typography>
                            </Box>

                            {isCollapsed ? (
                                <KeyboardArrowDownIcon />
                            ) : (
                                <KeyboardArrowUpIcon />
                            )}
                        </Box>
                    }
                />
            </CardActionArea>
            <Box aria-live="polite" sx={{ pb: 2, px: 2 }}>
                <Typography variant="subtitle2">
                    Angsuran semua unit usaha
                </Typography>
                {error ? (
                    <Typography color="error" variant="body2">
                        Total angsuran gagal dimuat.
                    </Typography>
                ) : isValidating || !data ? (
                    <Skeleton height={48} variant="rounded" />
                ) : (
                    <Box
                        component="dl"
                        sx={{
                            display: 'grid',
                            gap: 0.5,
                            gridTemplateColumns: '1fr auto',
                            m: 0,
                            mt: 0.5,
                        }}>
                        <Typography component="dt" variant="body2">
                            Jatuh tempo hingga hari ini
                        </Typography>
                        <Typography
                            align="right"
                            component="dd"
                            fontWeight={600}
                            variant="body2">
                            {numberToCurrency(data.due_rp)}
                        </Typography>
                        <Typography component="dt" variant="body2">
                            Total belum dibayar
                        </Typography>
                        <Typography
                            align="right"
                            component="dd"
                            fontWeight={600}
                            variant="body2">
                            {numberToCurrency(data.unpaid_rp)}
                        </Typography>
                    </Box>
                )}
            </Box>
            <Collapse in={!isCollapsed} unmountOnExit>
                <CardContent
                    sx={{
                        pt: 0,
                    }}>
                    <Typography color="GrayText" mt={1}>
                        Performa:
                    </Typography>

                    <TbsPerformanceChart user={creditor} />
                </CardContent>
            </Collapse>
        </Card>
    )
}
