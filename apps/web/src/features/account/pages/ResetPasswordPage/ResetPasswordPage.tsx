import { useState } from 'react';
import {
  Link as RouterLink,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import { useZodForm } from '../../../../shared/lib/form';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import PasswordTextField from '../../../../shared/ui/form/PasswordTextField/PasswordTextField';
import AuthSplitLayout from '../../components/AuthSplitLayout/AuthSplitLayout';
import { resetPassword } from '../../../../shared/api/account';
import { errorMessage } from '../../../../shared/api-client';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '../../lib/resetPasswordSchema';
import { buildResetPasswordPayload } from '../../lib/authForm';

const DEFAULTS = { password: '', confirmPassword: '' };

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { success, error } = useAppSnackbar();
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useZodForm(resetPasswordSchema, DEFAULTS);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!token) return;
    setLoading(true);
    try {
      await resetPassword(buildResetPasswordPayload(token, values));
      success('Senha redefinida com sucesso!');
      navigate('/login');
    } catch (err) {
      error(errorMessage(err, 'Não foi possível redefinir a senha.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      formTitle="Criar nova senha"
      formSubtitle="Defina uma nova senha para acessar sua conta."
    >
      {!token ? (
        <Stack spacing={2.5}>
          <Alert severity="warning">
            O link de redefinição está ausente ou inválido.
          </Alert>
          <Typography variant="body2" textAlign="center" color="text.secondary">
            <Link component={RouterLink} to="/esqueci-senha" fontWeight={700}>
              Solicitar novo link
            </Link>
          </Typography>
        </Stack>
      ) : (
        <Stack
          spacing={2.5}
          component="form"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <PasswordTextField
            label="Nova senha"
            autoComplete="new-password"
            error={errors.password}
            helperText={errors.password?.message}
            registerProps={register('password')}
          />
          <PasswordTextField
            label="Confirmar nova senha"
            autoComplete="new-password"
            error={errors.confirmPassword}
            helperText={errors.confirmPassword?.message}
            registerProps={register('confirmPassword')}
          />
          <LoadingButton
            type="submit"
            variant="contained"
            size="large"
            loading={loading}
          >
            Redefinir senha
          </LoadingButton>
        </Stack>
      )}
    </AuthSplitLayout>
  );
}
