import FormControl from '@mui/material/FormControl';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import PropTypes from 'prop-types';

import { FormLabel, pickerTextFieldSx } from '../style';

function DateTimeField({
  name,
  label,
  format,
  defaultValue = null,
  required = false,
  readonly = false,
}) {
  return (
    <FormControl fullWidth required={required} disabled={readonly}>
      <FormLabel>{label}</FormLabel>
      <DateTimePicker
        defaultValue={defaultValue}
        disabled={readonly}
        format={format}
        slotProps={{
          textField: {
            name,
            required,
            fullWidth: true,
            size: 'small',
            sx: pickerTextFieldSx,
          },
        }}
      />
    </FormControl>
  );
}

DateTimeField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  format: PropTypes.string.isRequired,
  defaultValue: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  required: PropTypes.bool,
  readonly: PropTypes.bool,
};

export default DateTimeField;
