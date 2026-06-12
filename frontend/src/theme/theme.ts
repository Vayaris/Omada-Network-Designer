import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0067b1', dark: '#004e86', light: '#d8efff' },
    secondary: { main: '#1f7a8c' },
    background: { default: '#f4f8fb', paper: '#ffffff' },
    text: { primary: '#172033', secondary: '#5d6b7a' },
    divider: '#dce6ee',
  },
  typography: {
    fontFamily: '"Aptos", "Segoe UI", sans-serif',
    h4: { fontWeight: 800, letterSpacing: '-0.04em' },
    h5: { fontWeight: 800, letterSpacing: '-0.03em' },
    h6: { fontWeight: 750 },
    button: { fontWeight: 700, textTransform: 'none' },
  },
  shape: { borderRadius: 14 },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: { styleOverrides: { root: { border: '1px solid #dce6ee', boxShadow: '0 18px 50px rgba(23,32,51,0.08)' } } },
  },
});
