import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createIntake,
  openStockOutDraft,
  intakePreviewPath,
  stockOutPreviewPath,
} from '../../../shared/api/inventory';
import type { StockDraftPlan } from '../lib/stockDrafts';
import { createSubmissionLock } from '../lib/submissionLock';

export function useSubmissionLock() {
  const [runExclusive] = useState(createSubmissionLock);
  return runExclusive;
}

/** Abre o rascunho planejado e leva à tela de revisão. */
export function useOpenStockDraft() {
  const navigate = useNavigate();
  return useCallback(
    async (plan: StockDraftPlan) => {
      if (plan.kind === 'intake') {
        const { intake } = await createIntake(plan.body);
        navigate(intakePreviewPath(intake.id));
      } else {
        const stockOut = await openStockOutDraft(plan.body);
        navigate(stockOutPreviewPath(stockOut.id));
      }
    },
    [navigate],
  );
}
