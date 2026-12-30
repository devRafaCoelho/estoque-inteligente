import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import { SEARCH_TEXT_FIELD_CONFIG } from './searchTextFieldConfig';

export type SearchTextFieldProps = TextFieldProps;

/** Campo de busca padronizado (ícone de lupa à esquerda). */
export default function SearchTextField({
  InputProps,
  size = SEARCH_TEXT_FIELD_CONFIG.defaultSize,
  ...props
}: SearchTextFieldProps) {
  return (
    <TextField
      size={size}
      fullWidth
      {...props}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon fontSize="small" color="action" />
          </InputAdornment>
        ),
        ...InputProps,
      }}
    />
  );
}
