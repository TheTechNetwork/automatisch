import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid';
import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import Container from 'components/Container';
import Form from 'components/Form';
import PageTitle from 'components/PageTitle';
import FormEditor from 'components/FormEditor/index.ee';
import * as URLS from 'config/urls';
import useFormatMessage from 'hooks/useFormatMessage';
import useForm from 'hooks/useForm.ee';
import useUpdateForm from 'hooks/useUpdateForm.ee';
import addKeyByNameInArrayOfObjects from 'helpers/addKeyByNameInArrayOfObjects';

export default function EditForm() {
  const formatMessage = useFormatMessage();
  const navigate = useNavigate();
  const { formId } = useParams();

  const { data, isLoading: isFormLoading } = useForm(formId);
  const { mutate, isLoading: isUpdateFormLoading } = useUpdateForm(formId);
  const defaultValues = data?.data;

  const handleFormUpdate = (values) => {
    const formData = {
      ...values,
      fields: addKeyByNameInArrayOfObjects(values.fields),
    };

    mutate(formData);

    navigate(URLS.FORMS);
  };

  return (
    <Container sx={{ py: 3, display: 'flex', justifyContent: 'center' }}>
      <Grid
        container
        size={{
          xs: 12,
          sm: 10,
          md: 9,
        }}
      >
        <Grid
          container
          size={12}
          sx={{ mb: [2, 5] }}
          columnSpacing={1.5}
          rowSpacing={3}
        >
          <Grid
            container
            size={{
              xs: 'grow',
              sm: 'grow',
            }}
            sx={{
              alignItems: 'center',
              height: 56,
            }}
          >
            <PageTitle>{formatMessage('editFormPage.title')}</PageTitle>
          </Grid>
        </Grid>

        {isFormLoading && (
          <CircularProgress
            data-test="edit-form-loader"
            sx={{ display: 'block', margin: '20px auto' }}
          />
        )}

        <Grid
          size={12}
          sx={{
            justifyContent: 'flex-end',
          }}
        >
          <Form
            data-test="edit-form"
            onSubmit={handleFormUpdate}
            defaultValues={defaultValues}
            render={({ formState: { isDirty, isValid }, control }) => (
              <FormEditor
                control={control}
                isDirty={isDirty}
                isValid={isValid}
                isLoading={isUpdateFormLoading || false}
                translationPrefix="editFormForm"
              />
            )}
          />
        </Grid>
      </Grid>
    </Container>
  );
}
