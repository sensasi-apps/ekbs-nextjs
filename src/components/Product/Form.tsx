// materials
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Grid from '@mui/material/GridLegacy'
import {
    FastField,
    FieldArray,
    type FormikErrors,
    type FormikProps,
} from 'formik'

// components
import FormikForm from '@/components/formik-form'
import NumericFormat from '@/components/numeric-format'
import FarmInputPermission from '@/enums/permissions/FarmInput'

// utils
import useIsAuthHasPermission from '@/hooks/use-is-auth-has-permission'
import type Product from '@/modules/farm-inputs/types/orms/product'
import errorsToHelperTextObj from '@/utils/errors-to-helper-text-obj'
import toDmy from '@/utils/to-dmy'
import TextFieldFastableComponent from '../text-field.fastable-component'
import ProductWarehouseArrayFields from './Form/ProductWarehouseArrayFields'

export default function ProductForm({
    values,
    isSubmitting,
    dirty,
    setFieldValue,
    errors,
    status,
    setSubmitting,
}: Omit<FormikProps<Partial<Product>>, 'errors'> & {
    errors: FormikErrors<Product>
}) {
    const isAuthHasPermission = useIsAuthHasPermission()
    const canDelete = isAuthHasPermission(FarmInputPermission.DELETE_PRODUCT)
    const isDeleted = Boolean(values.deleted_at)
    const isDisabled = isSubmitting || isDeleted

    return (
        <FormikForm
            dirty={dirty}
            id="product-form"
            isNew={!values.id}
            processing={isSubmitting}
            slotProps={{
                deleteButton: {
                    children: 'Nonaktifkan Produk',
                    confirmationText:
                        'Produk yang dinonaktifkan tidak akan muncul di daftar produk',
                    disabled: isDisabled,
                    onClick:
                        canDelete &&
                        values.id &&
                        !isDeleted &&
                        status?.handleDelete
                            ? () => {
                                  setSubmitting(true)
                                  void status
                                      .handleDelete()
                                      .finally(() => setSubmitting(false))
                              }
                            : undefined,
                    titleText: 'Nonaktifkan Produk',
                },
                submitButton: {
                    disabled: isDisabled,
                },
            }}
            submitting={isSubmitting}>
            {values.deleted_at && (
                <Alert
                    severity="warning"
                    sx={{
                        mb: 1,
                    }}>
                    Produk telah dinonaaktifkan pada tanggal{' '}
                    {toDmy(values.deleted_at)}.
                    {canDelete && values.id && status?.handleRestore && (
                        <Button
                            disabled={isSubmitting}
                            onClick={async () => {
                                setSubmitting(true)
                                try {
                                    await status.handleRestore()
                                } catch {
                                    // The API client displays the request error.
                                } finally {
                                    setSubmitting(false)
                                }
                            }}
                            type="button">
                            Aktifkan Kembali
                        </Button>
                    )}
                </Alert>
            )}

            <Grid columnSpacing={1.5} container>
                <Grid item sm={6} xs={12}>
                    <FastField
                        component={TextFieldFastableComponent}
                        disabled={isDisabled}
                        label="Nama"
                        name="name"
                        variant="standard"
                        {...errorsToHelperTextObj(errors.name)}
                    />
                </Grid>
                <Grid item sm={6} xs={12}>
                    <FastField
                        component={TextFieldFastableComponent}
                        disabled={isDisabled}
                        label="Kode"
                        name="code"
                        required={false}
                        variant="standard"
                        {...errorsToHelperTextObj(errors.code)}
                    />
                </Grid>
            </Grid>

            <FastField
                component={TextFieldFastableComponent}
                disabled={isDisabled}
                label="Kategori"
                name="category_name"
                variant="standard"
                {...errorsToHelperTextObj(errors.category_name)}
            />

            <FastField
                component={TextFieldFastableComponent}
                disabled={isDisabled}
                label="Deskripsi"
                minRows={2}
                multiline
                name="description"
                required={false}
                variant="standard"
                {...errorsToHelperTextObj(errors.description)}
            />

            <Grid columnSpacing={1.5} container mb={2}>
                <Grid item sm={8} xs={12}>
                    <NumericFormat
                        disabled={isDisabled}
                        inputProps={{
                            maxLength: 19,
                            minLength: 1,
                        }}
                        label="Persediaan Menipis Pada"
                        name="low_number"
                        onValueChange={({ floatValue }) =>
                            setFieldValue('low_number', floatValue)
                        }
                        required={false}
                        value={values.low_number}
                        variant="standard"
                        {...errorsToHelperTextObj(errors.low_number)}
                    />
                </Grid>
                <Grid item sm={4} xs={12}>
                    <FastField
                        component={TextFieldFastableComponent}
                        disabled={isDisabled}
                        label="Satuan"
                        name="unit"
                        variant="standard"
                        {...errorsToHelperTextObj(errors.unit)}
                    />
                </Grid>
            </Grid>

            <FieldArray
                name="warehouses"
                render={props => (
                    <ProductWarehouseArrayFields
                        {...props}
                        data={values.warehouses ?? []}
                        disabled={isDisabled}
                        errors={errors.warehouses}
                    />
                )}
            />
        </FormikForm>
    )
}
