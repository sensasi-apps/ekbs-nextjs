// types

// icons
import Add from '@mui/icons-material/Add'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
// materials
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Skeleton from '@mui/material/Skeleton'

import Typography from '@mui/material/Typography'
// vendors
import {
    FieldArray,
    type FieldArrayRenderProps,
    type FormikHelpers,
} from 'formik'
import { memo } from 'react'
import RpInputAdornment from '@/components/input-adornments/rp'
// components
import NumericFormat from '@/components/numeric-format'
import TextField from '@/components/text-field'
import type Warehouse from '@/modules/farm-inputs/enums/warehouse'
import type Product from '@/modules/farm-inputs/types/orms/product'
// utils

import errorsToHelperTextObj from '@/utils/errors-to-helper-text-obj'
import numberToCurrency from '@/utils/number-to-currency'
import type { EMPTY_FORM_DATA } from '../Form'

export function defaultSalePrice(
    product: Product | null,
    warehouse?: Warehouse | null,
) {
    return product?.warehouses.find(item => item.warehouse === warehouse)
        ?.default_sell_price
}

const ProductSaleDetailArrayField = memo(function ProductSaleDetailArrayField({
    warehouse,
    data: product_sale_details,
    products,
    productsById,
    isLoading,
    disabled,
    readOnly,
    errors,
}: {
    warehouse?: Warehouse
    products: Product[]
    productsById: ReadonlyMap<number, Product>
    isLoading: boolean
    data: typeof EMPTY_FORM_DATA.product_sale_details
    disabled?: boolean
    readOnly: boolean
    errors: Record<string, string>
}) {
    return (
        <FieldArray
            name="product_sale_details"
            render={({ replace, push, remove, form }) => (
                <>
                    {errors.product_id && (
                        <Typography color="error">
                            {errors.product_id}
                        </Typography>
                    )}
                    <Box
                        alignItems="center"
                        display="flex"
                        justifyContent="space-between">
                        <Typography
                            component="h3"
                            fontWeight={600}
                            variant="subtitle1">
                            Daftar barang
                        </Typography>
                        <Button
                            disabled={disabled}
                            onClick={() =>
                                push({
                                    product: null,
                                    product_id: null,
                                    rowKey: crypto.randomUUID(),
                                })
                            }
                            size="small"
                            startIcon={<Add />}>
                            Tambah barang
                        </Button>
                    </Box>
                    {product_sale_details?.map((row, index) => (
                        <SaleItem
                            disabled={disabled}
                            errors={errors}
                            index={index}
                            isLoading={isLoading}
                            key={row.rowKey}
                            product={
                                row.product_id == null
                                    ? null
                                    : (productsById.get(row.product_id) ?? null)
                            }
                            products={products}
                            readOnly={readOnly}
                            remove={remove}
                            replace={replace}
                            row={row}
                            setFieldValue={form.setFieldValue}
                            warehouse={warehouse}
                        />
                    ))}
                </>
            )}
            validateOnChange={Object.keys(errors).length > 0}
        />
    )
})

const SaleItem = memo(function SaleItem({
    row,
    index,
    disabled,
    readOnly,
    errors,
    products,
    product,
    isLoading,
    warehouse,
    replace,
    remove,
    setFieldValue,
}: {
    row: NonNullable<typeof EMPTY_FORM_DATA.product_sale_details>[number]
    index: number
    disabled?: boolean
    readOnly: boolean
    errors: Record<string, string>
    products: Product[]
    product: Product | null
    isLoading: boolean
    warehouse?: Warehouse
    setFieldValue: FormikHelpers<typeof EMPTY_FORM_DATA>['setFieldValue']
} & Pick<FieldArrayRenderProps, 'replace' | 'remove'>) {
    return (
        <Box
            sx={{
                borderBottom: 1,
                borderColor: 'divider',
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: {
                    md: 'minmax(0, 1fr) 125px 170px',
                    xs: 'minmax(0, 2fr) minmax(0, 3fr)',
                },
                py: 1.5,
            }}>
            <Box
                sx={{
                    gridColumn: { md: 'auto', xs: '1 / -1' },
                    minWidth: 0,
                }}>
                {readOnly ? (
                    <TextField
                        disabled
                        label="Nama Barang"
                        margin="none"
                        size="small"
                        value={row.product?.name ?? ''}
                    />
                ) : isLoading ? (
                    <Skeleton height="2.5em" variant="rounded" />
                ) : (
                    <Autocomplete
                        disabled={disabled}
                        getOptionDisabled={option =>
                            Boolean(warehouse && option.opnames?.[warehouse])
                        }
                        getOptionLabel={(option: Product) => {
                            const draft =
                                warehouse && option.opnames?.[warehouse]
                            return `#${option.id} - ${option.name}${draft ? ` · Sedang diopname #${draft}` : ''}`
                        }}
                        isOptionEqualToValue={(option, value) =>
                            option.id === value.id
                        }
                        onChange={(_, product) => {
                            replace(index, {
                                ...row,
                                product,
                                product_id: product?.id,
                                rp_per_unit: defaultSalePrice(
                                    product,
                                    warehouse,
                                ),
                            })
                        }}
                        options={products}
                        renderInput={params => (
                            <TextField
                                {...params}
                                label="Nama Barang"
                                margin="none"
                                size="small"
                                {...errorsToHelperTextObj(
                                    errors[
                                        `product_sale_details.${index}.product_id`
                                    ],
                                )}
                            />
                        )}
                        value={product}
                    />
                )}
            </Box>
            <NumericFormat
                allowNegative
                disabled={disabled}
                InputProps={{
                    endAdornment: (
                        <InputAdornment position="end">
                            {row.product?.unit}
                        </InputAdornment>
                    ),
                }}
                label="Jumlah"
                margin="none"
                min="1"
                onValueChange={({ floatValue }, source) => {
                    if (source.source === 'event')
                        setFieldValue(
                            `product_sale_details.${index}.qty`,
                            Math.abs(floatValue ?? 0),
                            false,
                        )
                }}
                size="small"
                value={row.qty ? Math.abs(row.qty) : ''}
                {...errorsToHelperTextObj(
                    errors[`product_sale_details.${index}.qty`],
                )}
            />
            <NumericFormat
                disabled={disabled}
                InputProps={{
                    startAdornment: <RpInputAdornment />,
                }}
                label="Harga"
                margin="none"
                min="1"
                onValueChange={({ floatValue }, source) => {
                    if (source.source === 'event')
                        setFieldValue(
                            `product_sale_details.${index}.rp_per_unit`,
                            floatValue,
                            false,
                        )
                }}
                size="small"
                value={row.rp_per_unit ?? ''}
                {...errorsToHelperTextObj(
                    errors[`product_sale_details.${index}.rp_per_unit`],
                )}
            />
            <Box
                sx={{
                    alignItems: 'center',
                    display: 'flex',
                    gap: 1,
                    gridColumn: '1 / -1',
                }}>
                {index > 0 && !disabled && (
                    <IconButton
                        aria-label={`Hapus barang ${index + 1}`}
                        color="error"
                        onClick={() => remove(index)}
                        size="small">
                        <DeleteOutline fontSize="small" />
                    </IconButton>
                )}
                <Typography color="text.secondary" ml="auto" variant="body2">
                    Subtotal
                </Typography>
                <Typography fontWeight={600} variant="body2">
                    {numberToCurrency(
                        Math.abs(row.qty ?? 0) * (row.rp_per_unit ?? 0),
                    )}
                </Typography>
            </Box>
        </Box>
    )
})

export default ProductSaleDetailArrayField
