import { useCallback, useState } from 'react';

export type ExpandableId = string | number;

/** Expansão exclusiva (um item aberto por vez) — preview de entrada/baixa, listas, etc. */
export function useExclusiveExpand(initialId: ExpandableId | null = null) {
  const [expandedId, setExpandedId] = useState<ExpandableId | null>(initialId);

  const isExpanded = useCallback(
    (id: ExpandableId | null | undefined) => expandedId === id,
    [expandedId],
  );

  const setExpanded = useCallback((id: ExpandableId, expanded: boolean) => {
    setExpandedId(expanded ? id : null);
  }, []);

  const toggle = useCallback((id: ExpandableId) => {
    setExpandedId((current) => (current === id ? null : id));
  }, []);

  const collapseAll = useCallback(() => {
    setExpandedId(null);
  }, []);

  return {
    expandedId,
    setExpandedId,
    isExpanded,
    setExpanded,
    toggle,
    collapseAll,
  };
}
