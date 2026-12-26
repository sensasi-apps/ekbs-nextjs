// types

// icons
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
// materials
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Fade from '@mui/material/Fade'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Grid from '@mui/material/GridLegacy'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import MuiTextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import type { UUID } from 'crypto'
import dayjs from 'dayjs'
// vendors
import { FastField, type FormikProps } from 'formik'
import { memo, useEffect, useId, useMemo, useState } from 'react'
import useSWR, { SWRConfig } from 'swr'
import DatePicker from '@/components/date-picker'
import FormikForm from '@/components/formik-form'
import SelectFromApi from '@/components/Global/SelectFromApi'
import RpInputAdornment from '@/components/input-adornments/rp'
import NumericFormat from '@/components/numeric-format'
import TextField from '@/components/text-field'
import TextFieldFastableComponent from '@/components/text-field.fastable-component'
import UserActivityLogs from '@/components/user-activity-logs'
import UserAutocomplete from '@/components/user-autocomplete'
import Role from '@/enums/role'
// hooks
import useIsAuthHasRole from '@/hooks/use-is-auth-has-role'
import axios from '@/lib/axios'
import DatatableEndpointEnum from '@/modules/farm-inputs/enums/datatable-endpoint'
import type Warehouse from '@/modules/farm-inputs/enums/warehouse'
import type ProductType from '@/modules/farm-inputs/types/orms/product'
// enums
import type ProductMovement from '@/modules/farm-inputs/types/orms/product-movement'
import type ProductSaleORM from '@/modules/farm-inputs/types/orms/product-sale'
import useSalesWarehouses from '@/modules/farm-inputs/use-sales-warehouses'
// modules
import type MinimalUser from '@/modules/user/types/minimal-user'
import type CashType from '@/types/orms/cash'
import type Wallet from '@/types/orms/wallet'
// utils
import debounce from '@/utils/debounce'
import errorsToHelperTextObj from '@/utils/errors-to-helper-text-obj'
import numberToCurrency from '@/utils/number-to-currency'
// components
import CreditorCard from '../user-loans/creditor-card'
import ProductSaleDetailArrayField, {
    defaultSalePrice,
} from './Form/ProductSaleDetailArrayField'

const emptyProducts: ProductType[] = []

const ProductSaleForm = memo(function ProductSaleForm({
    dirty,
    errors,
    isSubmitting,
    values: {
        at,
        receipt_whatsapp_no,
        payment_method,
        n_term_unit,
        n_term,
        adjustment_rp,
        product_sale_details,
        cashable_uuid,
        interest_percent,
        warehouse,
    },
    status,
    setFieldValue,
    setValues,
}: FormikProps<typeof EMPTY_FORM_DATA>) {
    const typedStatus: null | ProductSaleORM = status
    const { uuid, buyer_user, short_uuid, is_paid } = typedStatus ?? {}

    const [userAutocompleteValue, setUserAutocompleteValue] =
        useState<MinimalUser | null>(buyer_user ?? null)

    const isAuthHasRole = useIsAuthHasRole()

    const totalRp = useMemo(
        () =>
            product_sale_details?.reduce(
                (acc, { qty, rp_per_unit }) =>
                    acc + Math.abs(qty ?? 0) * (rp_per_unit ?? 0),
                0,
            ) ?? 0,
        [product_sale_details],
    )

    const { data: wallet, isLoading: isWalletLoading } = useSWR<Wallet>(
        userAutocompleteValue?.uuid && !is_paid
            ? `/wallets/user/${userAutocompleteValue?.uuid}`
            : null,
    )

    const isNew = !uuid
    const isDisabled = isSubmitting || !isNew
    const waitingForReceiptNumber =
        isNew &&
        !!userAutocompleteValue?.uuid &&
        receipt_whatsapp_no === undefined
    const isBalanceEnough = (wallet?.balance ?? 0) >= totalRp
    const locations = useSalesWarehouses()
    const warehouseAuto = locations.length === 1 ? locations[0] : undefined

    const selectedWarehouse = warehouse ?? warehouseAuto
    const { data: products = emptyProducts, isLoading } = useSWR<ProductType[]>(
        isNew ? DatatableEndpointEnum.PRODUCTS : null,
        url => axios.get(url).then(res => res.data.data),
        {
            revalidateOnMount: true,
        },
    )

    const productsById = useMemo(
        () => new Map(products.map(product => [product.id, product])),
        [products],
    )
    const blocked =
        isNew && selectedWarehouse
            ? product_sale_details
                  ?.map(row =>
                      row.product_id == null
                          ? undefined
                          : productsById.get(row.product_id),
                  )
                  .find(product => product?.opnames?.[selectedWarehouse])
            : undefined

    if (!isBalanceEnough && payment_method === 'wallet' && isNew) {
        setFieldValue('payment_method', null)
    }

    const saleDate: string | null | undefined = at
    const installmentAmount =
        n_term && n_term > 0
            ? Math.ceil(totalRp / n_term) +
              Math.ceil(totalRp * ((interest_percent ?? 0) / 100))
            : 0

    return (
        <FormikForm
            autoComplete="off"
            dirty={dirty}
            id="product-sale-form"
            isNew={false}
            onSubmitCapture={event => {
                if (blocked || waitingForReceiptNumber) {
                    event.preventDefault()
                    event.stopPropagation()
                }
            }}
            processing={isSubmitting}
            slotProps={{
                submitButton: {
                    disabled:
                        isDisabled ||
                        Boolean(blocked) ||
                        waitingForReceiptNumber,
                },
            }}
            submitting={isSubmitting}>
            {!isNew && (
                <Grid container spacing={1}>
                    <Grid item sm={9} xs={6}>
                        <TextField
                            disabled
                            label="UUID"
                            value={uuid}
                            variant="filled"
                        />
                    </Grid>

                    <Grid item sm={3} xs={6}>
                        <TextField
                            disabled
                            label="Kode"
                            value={short_uuid}
                            variant="filled"
                        />
                    </Grid>
                </Grid>
            )}

            <SaleDetails
                errors={errors}
                isDisabled={isDisabled}
                locations={locations}
                payment_method={payment_method}
                productsById={productsById}
                saleDate={saleDate}
                setFieldValue={setFieldValue}
                setUserAutocompleteValue={setUserAutocompleteValue}
                setValues={setValues}
                userAutocompleteValue={userAutocompleteValue}
                warehouse={warehouse}
            />
            {isNew && (
                <SWRConfig
                    key={userAutocompleteValue?.uuid ?? 'guest'}
                    value={{ provider: () => new Map() }}>
                    <ReceiptDestination
                        buyer={userAutocompleteValue?.uuid}
                        disabled={isSubmitting}
                        error={errors.receipt_whatsapp_no}
                        setFieldValue={setFieldValue}
                        value={receipt_whatsapp_no}
                    />
                </SWRConfig>
            )}
            <FastField
                component={TextFieldFastableComponent}
                disabled={isDisabled}
                label="Catatan"
                margin="dense"
                minRows={1}
                multiline
                name="note"
                required={false}
                size="small"
                {...errorsToHelperTextObj(errors.note)}
            />

            <Box sx={{ borderColor: 'divider', borderTop: 1, mt: 2, pt: 1.5 }}>
                {blocked && selectedWarehouse && (
                    <Alert severity="error">
                        {blocked.name} sedang diopname #
                        {blocked.opnames?.[selectedWarehouse]}. Hapus barang ini
                        atau pilih gudang lain.
                    </Alert>
                )}
                <ProductSaleDetailArrayField
                    data={product_sale_details}
                    disabled={isDisabled}
                    errors={errors}
                    isLoading={isLoading}
                    products={products}
                    productsById={productsById}
                    readOnly={!isNew}
                    warehouse={selectedWarehouse}
                />

                <Box
                    alignItems="baseline"
                    display="flex"
                    justifyContent="space-between"
                    py={1.5}>
                    <Typography color="text.secondary" variant="body2">
                        Total barang
                    </Typography>
                    <Typography fontWeight={600} variant="subtitle1">
                        {numberToCurrency(totalRp)}
                    </Typography>
                </Box>
            </Box>
            <PaymentMethods
                is_paid={is_paid}
                isBalanceEnough={isBalanceEnough}
                isDisabled={isDisabled}
                isWalletLoading={isWalletLoading}
                payment_method={payment_method}
                paymentError={errors.payment_method}
                setFieldValue={setFieldValue}
                userAutocompleteValue={userAutocompleteValue}
                wallet={wallet}
            />
            {payment_method === 'installment' && (
                <InstallmentFields
                    errors={errors}
                    interest_percent={interest_percent}
                    is_paid={is_paid}
                    isDisabled={isDisabled}
                    n_term={n_term}
                    n_term_unit={n_term_unit}
                    setFieldValue={setFieldValue}
                    userAutocompleteValue={userAutocompleteValue}
                />
            )}

            {isNew &&
                payment_method === 'installment' &&
                n_term_unit === 'bulan' && (
                    <InstallmentPreview
                        amount={installmentAmount}
                        at={saleDate}
                        rate={interest_percent}
                        term={n_term}
                        totalRp={totalRp}
                    />
                )}
            {payment_method === 'cash' && (
                <Box
                    sx={{
                        display: 'grid',
                        gap: 1.5,
                        gridTemplateColumns: { sm: '1fr 2fr', xs: '1fr' },
                        mt: 2,
                    }}>
                    <NumericFormat
                        allowNegative
                        decimalScale={0}
                        disabled={isDisabled}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        aria-label="Bulatkan ke ribuan"
                                        color="primary"
                                        disabled={isDisabled}
                                        onClick={() =>
                                            setFieldValue(
                                                'adjustment_rp',
                                                Math.ceil(totalRp / 1000) *
                                                    1000 -
                                                    totalRp,
                                            )
                                        }
                                        size="small">
                                        <AutoFixHighIcon />
                                    </IconButton>
                                </InputAdornment>
                            ),
                            startAdornment: <RpInputAdornment />,
                            sx: {
                                paddingRight: 0,
                            },
                        }}
                        inputProps={{
                            maxLength: 3,
                            minLength: 1,
                        }}
                        label="Penyesuaian"
                        margin="none"
                        name="adjustment_rp"
                        onValueChange={({ floatValue }) =>
                            debounce(() =>
                                setFieldValue('adjustment_rp', floatValue),
                            )
                        }
                        size="small"
                        value={adjustment_rp}
                        {...errorsToHelperTextObj(errors.adjustment_rp)}
                    />

                    <SelectFromApi
                        disabled={isDisabled}
                        endpoint="/data/cashes"
                        label="Telah Dibayar Ke Kas"
                        margin="none"
                        onValueChange={({ uuid }: CashType) =>
                            setFieldValue('cashable_uuid', uuid)
                        }
                        required
                        selectProps={{
                            name: 'cashable_uuid',
                            value: cashable_uuid,
                        }}
                        size="small"
                        {...errorsToHelperTextObj(errors.cashable_uuid)}
                    />
                </Box>
            )}
            {(payment_method === 'cash' ||
                payment_method === 'installment') && (
                <Box
                    sx={{
                        alignItems: 'baseline',
                        borderBlock: '1px solid',
                        borderColor: 'divider',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 1,
                        justifyContent: 'space-between',
                        mt: 2,
                        py: 1.5,
                    }}>
                    <Typography fontWeight={600}>Total pembayaran</Typography>
                    <Typography
                        color="primary.main"
                        fontWeight={700}
                        variant="h6">
                        {numberToCurrency(
                            payment_method === 'cash'
                                ? totalRp + (adjustment_rp ?? 0)
                                : n_term && n_term > 0
                                  ? installmentAmount * n_term
                                  : totalRp,
                        )}
                    </Typography>
                </Box>
            )}
            {isAuthHasRole(Role.FARM_INPUT_MANAGER) && !isNew && (
                <UserActivityLogs
                    data={typedStatus?.user_activity_logs ?? []}
                />
            )}
        </FormikForm>
    )
})

type SaleValues = typeof EMPTY_FORM_DATA
type SaleFormik = FormikProps<SaleValues>

const SaleDetails = memo(function SaleDetails({
    saleDate,
    setUserAutocompleteValue,
    errors,
    isDisabled,
    locations,
    productsById,
    payment_method,
    setFieldValue,
    setValues,
    userAutocompleteValue,
    warehouse,
}: {
    setUserAutocompleteValue: (user: MinimalUser | null) => void
    saleDate: string | null | undefined
    errors: SaleFormik['errors']
    isDisabled: boolean
    locations: Warehouse[]
    productsById: ReadonlyMap<number, ProductType>
    payment_method: SaleValues['payment_method']
    setFieldValue: SaleFormik['setFieldValue']
    setValues: SaleFormik['setValues']
    userAutocompleteValue: MinimalUser | null
    warehouse: SaleValues['warehouse']
}) {
    return (
        <>
            <Fade in={locations.length > 1} unmountOnExit>
                <FormControl
                    disabled={isDisabled}
                    size="small"
                    sx={{
                        alignItems: { sm: 'center' },
                        display: 'flex',
                        flexDirection: { sm: 'row', xs: 'column' },
                        gap: 1.5,
                        mb: 1,
                    }}>
                    <FormLabel id="gudang-buttons-group-label">
                        Gudang
                    </FormLabel>

                    <ToggleButtonGroup
                        aria-labelledby="gudang-buttons-group-label"
                        color="primary"
                        disabled={isDisabled}
                        exclusive
                        onChange={(_, value: Warehouse | null) =>
                            setValues(values => ({
                                ...values,
                                product_sale_details:
                                    values.product_sale_details?.map(row =>
                                        row.product_id != null
                                            ? {
                                                  ...row,
                                                  rp_per_unit: defaultSalePrice(
                                                      productsById.get(
                                                          row.product_id,
                                                      ) ?? null,
                                                      value,
                                                  ),
                                              }
                                            : row,
                                    ),
                                warehouse: value ?? undefined,
                            }))
                        }
                        size="small"
                        value={warehouse}>
                        {locations.map(warehouse => (
                            <ToggleButton key={warehouse} value={warehouse}>
                                {warehouse}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>

                    <FormHelperText error>{errors?.warehouse}</FormHelperText>
                </FormControl>
            </Fade>
            <Grid columnSpacing={1.5} container>
                <Grid item sm={6} xs={12}>
                    <DatePicker
                        disabled={isDisabled}
                        label="Tanggal"
                        maxDate={dayjs().add(1, 'day')}
                        onChange={date =>
                            setFieldValue('at', date?.format('YYYY-MM-DD'))
                        }
                        slotProps={{
                            textField: {
                                margin: 'dense',
                                name: 'at',
                                size: 'small',
                                ...errorsToHelperTextObj(errors.at),
                            },
                        }}
                        value={saleDate ? dayjs(saleDate) : null}
                    />
                </Grid>
                <Grid item sm={6} xs={12}>
                    <UserAutocomplete
                        disabled={isDisabled}
                        fullWidth
                        label="Pembeli"
                        onChange={(_, user) => {
                            setUserAutocompleteValue(user)
                            setValues(values => ({
                                ...values,
                                buyer_user_uuid: user?.uuid,
                                receipt_whatsapp_no: undefined,
                            }))
                        }}
                        size="small"
                        slotProps={{
                            textField: {
                                margin: 'dense',
                                required: ['installment', 'wallet'].includes(
                                    payment_method ?? '',
                                ),
                                ...errorsToHelperTextObj(
                                    errors.buyer_user_uuid,
                                ),
                            },
                        }}
                        value={userAutocompleteValue}
                    />
                </Grid>
            </Grid>
        </>
    )
})

const ReceiptDestination = memo(function ReceiptDestination({
    buyer,
    disabled,
    error,
    setFieldValue,
    value,
}: {
    buyer?: string
    disabled: boolean
    error?: string
    setFieldValue: SaleFormik['setFieldValue']
    value?: string
}) {
    const {
        data,
        isLoading,
        error: lookupError,
    } = useSWR<{
        registered: string | null
        previous: string[]
    }>(
        buyer
            ? '/farm-inputs/product-sales/receipt-destinations/' + buyer
            : null,
        url =>
            axios.get(url, { timeout: 5000 }).then(response => response.data),
        { keepPreviousData: false },
    )
    const registered = data?.registered
    useEffect(() => {
        if (value === undefined && (data || lookupError)) {
            setFieldValue('receipt_whatsapp_no', registered ?? '')
        }
    }, [data, lookupError, registered, value, setFieldValue])

    return (
        <Autocomplete
            disabled={disabled}
            filterOptions={(options, { inputValue }) => {
                if (inputValue === registered) return options
                const prefix = inputValue.replace(/\D/g, '').replace(/^0/, '62')
                return options.filter(number => number.startsWith(prefix))
            }}
            freeSolo
            fullWidth
            inputValue={value ?? ''}
            loading={isLoading}
            loadingText="Memuat nomor…"
            onInputChange={(_, number) =>
                setFieldValue('receipt_whatsapp_no', number)
            }
            openOnFocus
            options={
                data
                    ? registered
                        ? [registered, ...data.previous]
                        : data.previous
                    : []
            }
            renderInput={params => (
                <MuiTextField
                    {...params}
                    error={!!error}
                    helperText={
                        error ||
                        (lookupError
                            ? 'Nomor tidak dapat dimuat. Masukkan secara manual.'
                            : 'Opsional. Untuk pengiriman nota penjualan.')
                    }
                    label="Nomor WhatsApp"
                    margin="dense"
                    name="receipt_whatsapp_no"
                    type="tel"
                />
            )}
            renderOption={({ key, ...props }, number) => (
                <li key={key} {...props}>
                    {number} ·{' '}
                    {number === registered ? 'Terdaftar' : 'Nota sebelumnya'}
                </li>
            )}
            size="small"
        />
    )
})

const PaymentMethods = memo(function PaymentMethods({
    paymentError,
    isDisabled,
    isBalanceEnough,
    isWalletLoading,
    is_paid,
    payment_method,
    setFieldValue,
    userAutocompleteValue,
    wallet,
}: {
    paymentError: string | undefined
    isDisabled: boolean
    isBalanceEnough: boolean
    isWalletLoading: boolean
    is_paid: boolean | undefined
    payment_method: SaleValues['payment_method']
    setFieldValue: SaleFormik['setFieldValue']
    userAutocompleteValue: MinimalUser | null
    wallet: Wallet | undefined
}) {
    const walletBalanceId = useId()
    const showWalletBalance = Boolean(
        userAutocompleteValue?.uuid && !is_paid && (isWalletLoading || wallet),
    )
    return (
        <FormControl
            disabled={isDisabled}
            error={Boolean(paymentError)}
            fullWidth
            required
            size="small">
            <FormLabel
                id="payment_method"
                sx={{ color: 'text.primary', fontWeight: 600, mb: 1 }}>
                Metode pembayaran
            </FormLabel>
            <RadioGroup
                aria-labelledby="payment_method"
                name="payment_method"
                onChange={({ target: { value } }) =>
                    setFieldValue('payment_method', value)
                }
                sx={{
                    '& .MuiFormControlLabel-root': {
                        '&:focus-within': {
                            outline: '2px solid',
                            outlineColor: 'primary.main',
                        },
                        '&:has(:checked)': {
                            bgcolor: 'action.selected',
                            borderColor: 'primary.main',
                        },
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1,
                        m: 0,
                        minHeight: 44,
                        pr: 1,
                    },
                    display: 'grid',
                    gap: 1,
                    gridTemplateColumns: {
                        sm: 'repeat(3, 1fr)',
                        xs: '1fr',
                    },
                }}
                value={payment_method ?? ''}>
                <FormControlLabel
                    control={<Radio required size="small" />}
                    label="Tunai"
                    value="cash"
                />
                <FormControlLabel
                    control={
                        <Radio
                            disabled={
                                !userAutocompleteValue?.uuid ||
                                !wallet ||
                                !isBalanceEnough ||
                                isDisabled
                            }
                            size="small"
                            slotProps={{
                                input: {
                                    'aria-describedby': showWalletBalance
                                        ? walletBalanceId
                                        : undefined,
                                    'aria-label': 'Wallet',
                                },
                            }}
                        />
                    }
                    label={
                        <Box component="span" display="block" py={0.5}>
                            Wallet
                            {showWalletBalance && (
                                <Typography
                                    color={
                                        isWalletLoading || isBalanceEnough
                                            ? 'text.secondary'
                                            : 'error.main'
                                    }
                                    component="span"
                                    display="block"
                                    id={walletBalanceId}
                                    variant="caption">
                                    {isWalletLoading
                                        ? 'Memuat saldo wallet…'
                                        : 'Saldo wallet ' +
                                          numberToCurrency(
                                              wallet?.balance ?? 0,
                                          )}
                                </Typography>
                            )}
                        </Box>
                    }
                    value="wallet"
                />
                <FormControlLabel
                    control={
                        <Radio
                            disabled={
                                !userAutocompleteValue?.uuid || isDisabled
                            }
                            size="small"
                        />
                    }
                    label="Angsuran"
                    value="installment"
                />
            </RadioGroup>
            {paymentError && <FormHelperText>{paymentError}</FormHelperText>}
        </FormControl>
    )
})

const InstallmentFields = memo(function InstallmentFields({
    errors,
    interest_percent,
    isDisabled,
    is_paid,
    n_term,
    n_term_unit,
    setFieldValue,
    userAutocompleteValue,
}: {
    errors: SaleFormik['errors']
    interest_percent: SaleValues['interest_percent']
    isDisabled: boolean
    is_paid: boolean | undefined
    n_term: SaleValues['n_term']
    n_term_unit: SaleValues['n_term_unit']
    setFieldValue: SaleFormik['setFieldValue']
    userAutocompleteValue: MinimalUser | null
}) {
    return (
        <>
            {userAutocompleteValue?.uuid && !is_paid && (
                <Box mt={2}>
                    <CreditorCard data={userAutocompleteValue} />
                </Box>
            )}

            <Typography
                component="div"
                fontWeight={600}
                mt={2}
                variant="subtitle1">
                Rincian angsuran
            </Typography>

            <Box
                sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { sm: '1fr 1fr', xs: '1fr' },
                    mt: 1.5,
                }}>
                <NumericFormat
                    disabled={isDisabled}
                    InputProps={{
                        endAdornment: (
                            <InputAdornment position="end">%</InputAdornment>
                        ),
                    }}
                    label="Jasa"
                    margin="none"
                    name="interest_percent"
                    onValueChange={({ floatValue }) =>
                        setFieldValue(
                            'interest_percent',
                            floatValue,
                            Object.keys(errors).length > 0,
                        )
                    }
                    size="small"
                    value={interest_percent}
                    {...errorsToHelperTextObj(errors.interest_percent)}
                />

                <NumericFormat
                    decimalScale={0}
                    disabled={isDisabled}
                    InputProps={{
                        endAdornment: (
                            <InputAdornment position="end">
                                {n_term_unit === 'minggu' ? 'minggu' : 'bulan'}
                            </InputAdornment>
                        ),
                    }}
                    inputProps={{
                        maxLength: 2,
                        minLength: 1,
                    }}
                    label="Jangka Waktu"
                    margin="none"
                    min={1}
                    name="n_term"
                    onValueChange={({ floatValue }) =>
                        setFieldValue(
                            'n_term',
                            floatValue,
                            Object.keys(errors).length > 0,
                        )
                    }
                    size="small"
                    value={n_term}
                    {...errorsToHelperTextObj(errors.n_term)}
                />
            </Box>
            {errors.n_term_unit && (
                <FormHelperText error>{errors.n_term_unit}</FormHelperText>
            )}
        </>
    )
})

const InstallmentPreview = memo(function InstallmentPreview({
    at,
    term,
    rate,
    totalRp,
    amount,
}: {
    at?: string | null
    term?: number | null
    rate?: number | null
    totalRp: number
    amount: number
}) {
    if (
        !at ||
        !term ||
        !Number.isInteger(term) ||
        term < 1 ||
        term > 99 ||
        rate == null ||
        !Number.isFinite(rate) ||
        rate < 0 ||
        totalRp <= 0
    )
        return null

    const saleDate = dayjs(at)
    if (!saleDate.isValid()) return null

    const firstDue = saleDate.date(3).add(saleDate.date() > 3 ? 1 : 0, 'month')
    return (
        <Box mt={2}>
            <Typography component="h3" fontWeight={600} variant="subtitle1">
                Simulasi angsuran
            </Typography>
            <TableContainer>
                <Table aria-label="Simulasi angsuran" size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>Ke</TableCell>
                            <TableCell>Jatuh tempo</TableCell>
                            <TableCell align="right">Angsuran</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.from({ length: term }, (_, index) => {
                            const due = firstDue.add(index, 'month')
                            return (
                                <TableRow key={due.format('YYYY-MM-DD')}>
                                    <TableCell>{index + 1}</TableCell>
                                    <TableCell>
                                        {due.format('DD/MM/YYYY')}
                                    </TableCell>
                                    <TableCell align="right">
                                        {numberToCurrency(amount)}
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    )
})

export default ProductSaleForm

export const EMPTY_FORM_DATA: Partial<{
    receipt_whatsapp_no: string
    buyer_user_uuid: null | ProductSaleORM['buyer_user_uuid']
    at: null | ProductSaleORM['at']
    note: '' | ProductSaleORM['note']
    warehouse: ProductMovement['warehouse']

    product_sale_details: {
        rowKey: string | number
        product_id: null | number
        product: null | Pick<ProductType, 'name' | 'unit'>
        qty?: number
        rp_per_unit?: number
    }[]

    // payment
    payment_method: null | 'cash' | 'installment' | 'wallet'
    cashable_uuid: '' | UUID

    adjustment_rp?: number

    // payment installment
    interest_percent: ProductSaleORM['interest_percent']
    n_term: ProductSaleORM['n_term']
    n_term_unit: null | ProductSaleORM['n_term_unit']
}> = {
    buyer_user_uuid: null,
    cashable_uuid: '',
    interest_percent: 4,
    n_term_unit: 'bulan',
    note: '',

    payment_method: null,
    product_sale_details: [
        {
            product: null,
            product_id: null,
            rowKey: 'initial',
        },
    ],
}

export const EMPTY_FORM_STATUS: null | ProductSaleORM = null
