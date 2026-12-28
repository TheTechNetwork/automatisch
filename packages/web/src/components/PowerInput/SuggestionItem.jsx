import React from 'react';
import PropTypes from 'prop-types';

import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';

const SuggestionItem = (props) => {
  const { index, style, data, onSuggestionClick, ariaAttributes } = props;
  const suboption = data[index];
  return (
    <ListItemButton
      sx={{ pl: 4 }}
      divider
      onClick={() => onSuggestionClick(suboption)}
      data-test="power-input-suggestion-item"
      style={style}
      {...ariaAttributes}
    >
      <ListItemText
        primary={suboption.label}
        secondary={suboption.sampleValue || ''}
        slotProps={{
          primary: {
            variant: 'subtitle1',
            title: 'Property name',
            sx: { fontWeight: 700 },
          },

          secondary: {
            variant: 'subtitle2',
            title: 'Sample value',
            noWrap: true,
          },
        }}
      />
    </ListItemButton>
  );
};

SuggestionItem.propTypes = {
  index: PropTypes.number.isRequired,
  style: PropTypes.object,
  data: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string,
      sampleValue: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    }),
  ).isRequired,
  onSuggestionClick: PropTypes.func.isRequired,
  ariaAttributes: PropTypes.object,
};

export default SuggestionItem;
