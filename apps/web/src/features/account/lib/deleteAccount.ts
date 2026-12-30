export const DELETE_ACCOUNT_CONFIRMATION = 'EXCLUIR';

export function isDeleteAccountConfirmed(confirmation: string): boolean {
  return confirmation === DELETE_ACCOUNT_CONFIRMATION;
}

export interface DeleteAccountDeps {
  deleteAccount: () => Promise<unknown>;
  clearSession: () => void;
  onDeleted: () => void;
}

/**
 * Exclui a conta e só então encerra a sessão. Se a API recusar, o erro
 * sobe e a sessão continua.
 */
export async function deleteAccountAndSignOut(
  confirmation: string,
  { deleteAccount, clearSession, onDeleted }: DeleteAccountDeps,
): Promise<boolean> {
  if (!isDeleteAccountConfirmed(confirmation)) return false;
  await deleteAccount();
  clearSession();
  onDeleted();
  return true;
}
