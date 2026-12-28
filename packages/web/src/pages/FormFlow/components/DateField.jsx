import FormControl from '@mui/material/FormControl';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import PropTypes from 'prop-types';

import { FormLabel, pickerTextFieldSx } from '../style';

function DateField({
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
      <DatePicker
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

DateField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  format: PropTypes.string.isRequired,
  defaultValue: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  required: PropTypes.bool,
  readonly: PropTypes.bool,
};

export default DateField;
