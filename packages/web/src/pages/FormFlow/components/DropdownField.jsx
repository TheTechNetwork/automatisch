import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import PropTypes from 'prop-types';

import useFormatMessage from 'hooks/useFormatMessage';
import { FormLabel, Input } from '../style';

function DropdownField({
  name,
  label,
  options = [],
  defaultValue = '',
  required = false,
  readonly = false,
}) {
  const formatMessage = useFormatMessage();

  return (
    <FormControl fullWidth required={required} disabled={readonly}>
      <FormLabel>{label}</FormLabel>
      <Select
        name={name}
        defaultValue={defaultValue}
        displayEmpty
        input={<Input />}
        renderValue={(value) =>
          value || (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {formatMessage('formFlow.chooseOption')}
            </Box>
          )
        }
        required={required}
        disabled={readonly}
      >
        {options.map((option, index) => (
          <MenuItem key={index} value={option.value}>
            {option.value}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

DropdownField.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
    }),
  ),
  defaultValue: PropTypes.string,
  required: PropTypes.bool,
  readonly: PropTypes.bool,
};

export default DropdownField;
