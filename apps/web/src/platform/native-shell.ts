export interface ShellDriver {
  onBack(handler: (canGoBack: boolean) => void): void;
  minimize(): void;
  goBack(): void;
  /** Fecha um diálogo aberto; `false` se não havia nenhum. */
  closeDialog(): boolean;
}

export function handleBackButton(driver: ShellDriver) {
  driver.onBack((canGoBack) => {
    if (driver.closeDialog()) return;
    if (canGoBack) driver.goBack();
    else driver.minimize();
  });
}

/** Os diálogos e menus do MUI fecham com Esc. */
export function closeTopDialog(doc: Document = document): boolean {
  const modals = doc.querySelectorAll('.MuiModal-root:not(.MuiModal-hidden)');
  const top = modals[modals.length - 1];
  const target = top?.querySelector(
    '[role="dialog"], [role="presentation"], [tabindex]',
  );
  if (!target) return false;
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  return true;
}
