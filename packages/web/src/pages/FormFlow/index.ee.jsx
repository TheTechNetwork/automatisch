import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Container from 'components/Container';
import * as React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterLuxon } from '@mui/x-date-pickers/AdapterLuxon';
import ArrayField from './components/ArrayField';
import StringField from './components/StringField';
import MultilineField from './components/MultilineField';
import CheckboxField from './components/CheckboxField';
import DropdownField from './components/DropdownField';
import DateField from './components/DateField';
import TimeField from './components/TimeField';
import DateTimeField from './components/DateTimeField';
import { FormLabel } from './style';

import useFlowForm from 'hooks/useFlowForm.ee';
import useCreateFormSubmission from 'hooks/useCreateFormSubmission.ee';
import useFormatMessage from 'hooks/useFormatMessage';

export default function FormFlow() {
  const { flowId } = useParams();
  const [searchParams] = useSearchParams();
  const formatMessage = useFormatMessage();
  const { data: flow, isLoading } = useFlowForm(flowId);
  const {
    mutate: createFormSubmission,
    isSuccess,
    data: submissionResult,
  } = useCreateFormSubmission(flow?.data.webhookUrl);

  // Get user's locale from browser
  const userLocale = navigator.language || 'en-US';

  // Get locale-specific date/time formats
  const getDateFormat = () => {
    // Common locale formats
    const formats = {
      'en-US': 'MM/dd/yyyy',
      'en-GB': 'dd/MM/yyyy',
      de: 'dd.MM.yyyy',
      fr: 'dd/MM/yyyy',
      es: 'dd/MM/yyyy',
      it: 'dd/MM/yyyy',
      pt: 'dd/MM/yyyy',
      ja: 'yyyy/MM/dd',
      zh: 'yyyy/MM/dd',
      ko: 'yyyy/MM/dd',
    };
    return (
      formats[userLocale] || formats[userLocale.split('-')[0]] || 'MM/dd/yyyy'
    );
  };

  const getTimeFormat = () => {
    // Check if locale uses 24-hour format
    const uses24Hour = !new Intl.DateTimeFormat(userLocale, { hour: 'numeric' })
      .format(new Date())
      .includes('AM');
    return uses24Hour ? 'HH:mm' : 'hh:mm a';
  };

  if (isLoading) return formatMessage('formFlow.loading');

  const formFields = flow.data.fields;

  const searchParamsObject = Object.fromEntries(searchParams.entries());

  const handleSubmit = (event) => {
    event.preventDefault();

    const formData = new FormData(event.target);
    const formDataObject = {};

    // Get array field keys for quick lookup
    const arrayFieldKeys = new Set(
      formFields?.filter((f) => f.type === 'array').map((f) => f.key) || [],
    );

    // Process form data
    for (const [key, value] of formData.entries()) {
      const [fieldName, index, subfieldKey] = key.split('.');

      if (subfieldKey && arrayFieldKeys.has(fieldName)) {
        // Handle array field entry
        formDataObject[fieldName] = formDataObject[fieldName] || [];
        formDataObject[fieldName][index] =
          formDataObject[fieldName][index] || {};
        formDataObject[fieldName][index][subfieldKey] = value;
      } else if (!arrayFieldKeys.has(key)) {
        // Handle regular field
        formDataObject[key] = value;
      }
    }

    // Merge with search params, excluding array field dotted notation
    const data = Object.entries(searchParamsObject).reduce(
      (acc, [key, value]) => {
        const [fieldName] = key.split('.');
        if (!key.includes('.') || !arrayFieldKeys.has(fieldName)) {
          acc[key] = value;
        }
        return acc;
      },
      formDataObject,
    );

    createFormSubmission(data, {
      onSuccess: (result) => {
        if (result.type === 'redirect') {
          window.location.href = result.data;
          return;
        }

        if (flow.data.asyncRedirectUrl) {
          window.location.href = flow.data.asyncRedirectUrl;
          return;
        }
      },
    });
  };

  return (
    <LocalizationProvider dateAdapter={AdapterLuxon} adapterLocale={userLocale}>
      <Box sx={{ display: 'flex', flex: 1, alignItems: 'center', pb: 5 }}>
        <Container maxWidth="sm">
          <Typography
            gutterBottom
            component="h1"
            variant="h3"
            sx={{ color: 'primary.main', fontSize: { xs: '2.25rem' } }}
          >
            {flow.data.displayName}
          </Typography>

          {flow.data.description && (
            <Typography
              variant="body1"
              sx={{
                mb: 3,
                color: 'text.secondary',
                fontSize: { xs: '1.125rem' },
              }}
            >
              {flow.data.description}
            </Typography>
          )}

          <Stack
            component="form"
            direction="column"
            onSubmit={handleSubmit}
            sx={{
              gap: 2,
            }}
          >
            {formFields?.map(
              ({
                name,
                type,
                key,
                options,
                required,
                readonly,
                validationFormat,
                validationPattern,
                validationHelperText,
                fields,
                minItems,
                maxItems,
              }) => (
                <React.Fragment key={key}>
                  {type === 'string' && (
                    <StringField
                      name={key}
                      label={name}
                      defaultValue={searchParamsObject[key] || ''}
                      required={required}
                      readonly={readonly}
                      validationFormat={validationFormat}
                      validationPattern={validationPattern}
                      validationHelperText={validationHelperText}
                      onChange={(e) => {
                        // Clear custom validity on change
                        e.target.setCustomValidity('');
                      }}
                    />
                  )}

                  {type === 'multiline' && (
                    <MultilineField
                      name={key}
                      label={name}
                      defaultValue={searchParamsObject[key] || ''}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'checkbox' && (
                    <CheckboxField
                      name={key}
                      label={name}
                      defaultValue={searchParamsObject[key]}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'dropdown' && (
                    <DropdownField
                      name={key}
                      label={name}
                      options={options || []}
                      defaultValue={searchParamsObject[key] || ''}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'date' && (
                    <DateField
                      name={key}
                      label={name}
                      format={getDateFormat()}
                      defaultValue={searchParamsObject[key] || null}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'time' && (
                    <TimeField
                      name={key}
                      label={name}
                      format={getTimeFormat()}
                      defaultValue={searchParamsObject[key] || null}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'datetime' && (
                    <DateTimeField
                      name={key}
                      label={name}
                      format={`${getDateFormat()} ${getTimeFormat()}`}
                      defaultValue={searchParamsObject[key] || null}
                      required={required}
                      readonly={readonly}
                    />
                  )}

                  {type === 'array' && (
                    <FormControl fullWidth>
                      <FormLabel>{name}</FormLabel>
                      <ArrayField
                        name={key}
                        fields={fields}
                        minItems={minItems}
                        maxItems={maxItems}
                        searchParamsObject={searchParamsObject}
                        dateFormat={getDateFormat()}
                        timeFormat={getTimeFormat()}
                      />
                    </FormControl>
                  )}
                </React.Fragment>
              ),
            )}

            <Button variant="contained" size="small" type="submit">
              {flow.data.submitButtonText ||
                formatMessage('formFlow.submitButton')}
            </Button>

            {isSuccess && (
              <Alert
                icon={false}
                severity="success"
                ref={(node) =>
                  node?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  })
                }
              >
                {submissionResult?.data ||
                  flow.data.responseMessage ||
                  formatMessage('formFlow.successMessage')}
              </Alert>
            )}
          </Stack>
        </Container>
      </Box>
    </LocalizationProvider>
  );
}
