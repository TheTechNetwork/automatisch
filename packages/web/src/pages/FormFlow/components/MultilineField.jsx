import FormControl from '@mui/material/FormControl';
import PropTypes from 'prop-types';

import { FormLabel, Input } from '../style';

function MultilineField({
  name,
  label,
  defaultValue = '',
  required = false,
  readonly = false,
  minRows = 3,
}) {
  return (
    <FormControl fullWidth required={required} disabled={readonly}>
      <FormLabel>{label}</FormLabel>
      <Input
        multiline
        name={name}
        defaultValue={defaultValue}
        minRows={minRows}
        required={required}
        disabled={readonly}
      />
    </FormControl>
  );
}

MultilineField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  defaultValue: PropTypes.string,
  required: PropTypes.bool,
  readonly: PropTypes.bool,
  minRows: PropTypes.number,
};

export default MultilineField;
