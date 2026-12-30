/**
 * Ignora novas execuções enquanto uma estiver em andamento. A trava é
 * síncrona, então segura cliques duplos antes de a tela ser atualizada.
 */
export function createSubmissionLock() {
  let locked = false;
  return async function runExclusive(task: () => Promise<void>) {
    if (locked) return;
    locked = true;
    try {
      await task();
    } finally {
      locked = false;
    }
  };
}
