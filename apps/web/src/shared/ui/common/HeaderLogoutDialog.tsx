import ConfirmDialog from './ConfirmDialog/ConfirmDialog';

interface Props {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

export default function HeaderLogoutDialog({
  open,
  onCancel,
  onConfirm,
  loading = false,
}: Props) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onCancel}
      title="Confirmar saída"
      description="Tem certeza que deseja sair da sua conta?"
      onConfirm={onConfirm}
      confirmLoading={loading}
      cancelLabel="Cancelar"
      confirmLabel="Sair"
      confirmColor="error"
    />
  );
}
