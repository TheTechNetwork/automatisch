import InputBase, { inputBaseClasses } from '@mui/material/InputBase';
import MuiFormLabel, { formLabelClasses } from '@mui/material/FormLabel';
import { styled } from '@mui/material/styles';

const BORDER_RADIUS = 8;

export const FormLabel = styled(MuiFormLabel)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontSize: theme.typography.pxToRem(14),
  fontWeight: 500,
  lineHeight: 1.5,
  marginBottom: theme.spacing(0.75),
  // The theme's phone-size text styles would otherwise win here.
  [theme.breakpoints.down('sm')]: {
    fontSize: theme.typography.pxToRem(14),
  },
  '&.Mui-focused': {
    color: theme.palette.text.primary,
  },
  [`& .${formLabelClasses.asterisk}`]: {
    color: theme.palette.error.main,
  },
}));

export const Input = styled(InputBase)(({ theme }) => ({
  minHeight: 36,
  padding: theme.spacing(0, 1.5),
  backgroundColor: theme.palette.background.paper,
  border: '1px solid rgba(0, 0, 0, 0.23)',
  borderRadius: BORDER_RADIUS,
  '&:hover': {
    borderColor: 'rgba(0, 0, 0, 0.32)',
  },
  [`&.${inputBaseClasses.focused}`]: {
    borderColor: theme.palette.primary.main,
    boxShadow: `inset 0 0 0 1px ${theme.palette.primary.main}`,
  },
  [`&.${inputBaseClasses.disabled}`]: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderColor: 'rgba(0, 0, 0, 0.12)',
  },
  [`&.${inputBaseClasses.multiline}`]: {
    padding: theme.spacing(0.75, 1.5),
  },
  [`& .${inputBaseClasses.input}`]: {
    padding: 0,
    borderRadius: BORDER_RADIUS,
  },
  '& .MuiSelect-select': {
    backgroundColor: 'transparent',
  },
}));

// The date and time pickers bring their own text field.
export const pickerTextFieldSx = {
  '& .MuiPickersOutlinedInput-root': {
    borderRadius: `${BORDER_RADIUS}px`,
    backgroundColor: 'background.paper',
    minHeight: 36,
    padding: '0 12px',
    '&:hover .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: 'rgba(0, 0, 0, 0.32)',
    },
    '&.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: 'primary.main',
    },
    '&.Mui-disabled': {
      backgroundColor: 'rgba(0, 0, 0, 0.05)',
    },
  },
  '& .MuiPickersInputBase-sectionsContainer': {
    padding: '6px 0',
    fontSize: '0.875rem',
  },
};

export const addButtonSx = {
  borderRadius: '6px',
  backgroundColor: 'action.hover',
  '&:hover': {
    backgroundColor: 'action.selected',
  },
};
