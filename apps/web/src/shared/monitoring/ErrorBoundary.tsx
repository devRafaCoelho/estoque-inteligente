import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Component, type ReactNode } from 'react';
import { reportError } from './monitoring';

/** Evita a tela em branco quando um componente falha ao renderizar. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    reportError(error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Box sx={{ p: 4, textAlign: 'center' }} role="alert">
        <Typography variant="h6" gutterBottom>
          Algo deu errado
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Não foi possível mostrar esta tela. Recarregue para continuar.
        </Typography>
        <Button variant="contained" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </Box>
    );
  }
}
