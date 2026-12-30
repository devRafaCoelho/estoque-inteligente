import Button from '@mui/material/Button';
import { Component, type ReactNode } from 'react';
import StatusPage from '../ui/StatusPage/StatusPage';
import {
  ERROR_BOUNDARY_COPY,
  goHomeAfterBoundaryError,
  reloadAfterBoundaryError,
  reportBoundaryError,
} from './errorBoundaryFallback';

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
    reportBoundaryError(error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <StatusPage
        role="alert"
        title={ERROR_BOUNDARY_COPY.title}
        subtitle={ERROR_BOUNDARY_COPY.subtitle}
        actions={
          <>
            <Button
              variant="contained"
              fullWidth
              onClick={reloadAfterBoundaryError}
            >
              {ERROR_BOUNDARY_COPY.reload}
            </Button>
            <Button
              variant="outlined"
              fullWidth
              onClick={goHomeAfterBoundaryError}
            >
              {ERROR_BOUNDARY_COPY.home}
            </Button>
          </>
        }
      />
    );
  }
}
