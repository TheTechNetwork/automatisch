import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import PropTypes from 'prop-types';

function CheckboxField({
  name,
  label,
  defaultValue,
  required = false,
  readonly = false,
}) {
  const defaultChecked = defaultValue === 'true' || defaultValue === 'on';

  return (
    <FormControl required={required} disabled={readonly}>
      <FormControlLabel
        label={label}
        control={
          <Checkbox
            name={name}
            defaultChecked={defaultChecked}
            value="true"
            required={required}
            disabled={readonly}
            size="small"
            sx={{ py: 0 }}
          />
        }
      />
    </FormControl>
  );
}

CheckboxField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  defaultValue: PropTypes.string,
  required: PropTypes.bool,
  readonly: PropTypes.bool,
};

export default CheckboxField;
