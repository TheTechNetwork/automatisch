import * as React from 'react';
import PropTypes from 'prop-types';
import MuiContainer from '@mui/material/Container';

// A sized Grid takes its columns from the Grid container around it. The pages
// put one straight into this container, so it has to provide them.
const gridParent = {
  '--Grid-parent-columns': 12,
  '--Grid-parent-columnSpacing': '0px',
};

export default function Container({ maxWidth = 'lg', sx = null, ...props }) {
  return <MuiContainer maxWidth={maxWidth} {...props} sx={[gridParent, sx]} />;
}

Container.propTypes = {
  maxWidth: PropTypes.oneOf([
    'xs',
    'sm',
    'md',
    'lg',
    'xl',
    false,
    PropTypes.string,
  ]),
  sx: PropTypes.oneOfType([PropTypes.array, PropTypes.func, PropTypes.object]),
};
