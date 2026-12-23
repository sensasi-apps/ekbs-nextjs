import PrintIcon from '@mui/icons-material/Print'
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useRef, useState } from 'react'
import { useReactToPrint } from 'react-to-print'
import DialogWithTitle from '@/components/dialog-with-title'
import ProductSaleReceipt from '@/components/pages/farm-input-product-sales/Receipt'
import PrintLayout from '@/components/print-layout'
import type ProductSaleORM from '@/modules/farm-inputs/types/orms/product-sale'
import formatNumber from '@/utils/format-number'
import toDmy from '@/utils/to-dmy'

export default function PrintSaleButton({ data }: { data: ProductSaleORM }) {
    const [open, setOpen] = useState(false)
    return (
        <>
            <Tooltip arrow title="Cetak nota">
                <IconButton
                    aria-label={`Cetak nota ${data.short_uuid}`}
                    onClick={() => setOpen(true)}
                    size="small">
                    <PrintIcon />
                </IconButton>
            </Tooltip>
            {open && <PrintOptions close={() => setOpen(false)} data={data} />}
        </>
    )
}

function PrintOptions({
    data,
    close,
}: {
    data: ProductSaleORM
    close: () => void
}) {
    const paper = useRef<HTMLDivElement>(null)
    const thermal = useRef<HTMLDivElement>(null)
    const options = {
        documentTitle: `Nota-SAPRODI-${data.short_uuid}`,
        preserveAfterPrint: window.innerWidth < 768,
    }
    const printPaper = useReactToPrint({
        ...options,
        contentRef: paper,
        pageStyle:
            '@page { margin: 12mm } body { margin: 0; color: black; background: white }',
    })
    const printThermal = useReactToPrint({
        ...options,
        contentRef: thermal,
        pageStyle:
            '@page { margin: 0 } body { margin: 0; color: black; background: white }',
    })
    return (
        <DialogWithTitle
            disableRestoreFocus={false}
            onClose={close}
            open
            title={`Cetak nota #${data.short_uuid}`}>
            <Stack spacing={1.5}>
                {[
                    {
                        hint: 'Gunakan printer biasa atau pilih “Simpan sebagai PDF” di menu cetak',
                        Icon: PrintIcon,
                        label: 'Cetak di kertas',
                        print: printPaper,
                    },
                    {
                        hint: 'Pilih ukuran kertas 58 mm atau 80 mm',
                        Icon: ReceiptIcon,
                        label: 'Cetak termal',
                        print: printThermal,
                    },
                ].map(({ label, hint, Icon, print }) => (
                    <Button
                        key={label}
                        onClick={() => print()}
                        sx={{
                            gap: 2,
                            justifyContent: 'flex-start',
                            minHeight: 80,
                            p: 2,
                            textAlign: 'left',
                            textTransform: 'none',
                        }}
                        variant="outlined">
                        <Icon fontSize="large" />
                        <span>
                            <Typography
                                component="span"
                                display="block"
                                fontWeight={600}>
                                {label}
                            </Typography>
                            <Typography
                                color="text.secondary"
                                component="span"
                                variant="body2">
                                {hint}
                            </Typography>
                        </span>
                    </Button>
                ))}
                <Button onClick={close}>Batal</Button>
            </Stack>
            <div hidden>
                <div ref={paper}>
                    <PrintLayout>
                        <ProductSaleReceipt data={data} />
                    </PrintLayout>
                </div>
                <div
                    ref={thermal}
                    style={{
                        background: 'white',
                        color: 'black',
                        font: '11px/1.5 monospace',
                        margin: 'auto',
                        maxWidth: '72mm',
                        overflowWrap: 'anywhere',
                        padding: '3mm',
                    }}>
                    <strong>NOTA PENJUALAN SAPRODI</strong>
                    <div>
                        #{data.short_uuid} · {toDmy(data.at)}
                    </div>
                    <div>Pelanggan: {data.buyer_user?.name ?? '-'}</div>
                    <div>
                        Kasir: {data.user_activity_logs?.[0]?.user?.name ?? '-'}
                    </div>
                    <div>Pembayaran: {data.payment_method_id}</div>
                    <hr />
                    {data.product_movement_details.map(
                        ({ product_id, product_state, qty, rp_per_unit }) => (
                            <div
                                key={product_id}
                                style={{
                                    breakInside: 'avoid',
                                    marginBottom: 6,
                                }}>
                                <strong>{product_state.name}</strong>
                                <div>
                                    {formatNumber(Math.abs(qty))}{' '}
                                    {product_state.unit} ×{' '}
                                    {formatNumber(rp_per_unit)}
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    Rp{' '}
                                    {formatNumber(Math.abs(qty) * rp_per_unit)}
                                </div>
                            </div>
                        ),
                    )}
                    <hr />
                    {!!data.adjustment_rp && (
                        <div>
                            Penyesuaian: Rp {formatNumber(data.adjustment_rp)}
                        </div>
                    )}
                    {data.payment_method === 'installment' && (
                        <div>
                            Jasa: Rp{' '}
                            {formatNumber(data.total_rp - data.total_base_rp)}
                        </div>
                    )}
                    <strong>TOTAL Rp {formatNumber(data.total_rp)}</strong>
                    {data.payment_method === 'installment' && (
                        <>
                            <hr />
                            <strong>
                                JADWAL ANGSURAN (
                                {data.installments?.length ?? 0} kali)
                            </strong>
                            {data.installments?.map(item => (
                                <div key={item.n_th}>
                                    <strong>
                                        Angsuran {item.n_th}/
                                        {data.installments?.length}
                                    </strong>
                                    <div>
                                        Jatuh tempo:{' '}
                                        {toDmy(item.should_be_paid_at)}
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        Rp {formatNumber(item.amount_rp)}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>
            </div>
        </DialogWithTitle>
    )
}
