import FormControl from '@mui/material/FormControl';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import PropTypes from 'prop-types';

import { FormLabel, pickerTextFieldSx } from '../style';

function TimeField({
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
      <TimePicker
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

TimeField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  format: PropTypes.string.isRequired,
  defaultValue: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  required: PropTypes.bool,
  readonly: PropTypes.bool,
};

export default TimeField;
