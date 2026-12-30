import { useEffect, useMemo, useState } from 'react';
import {
  buildCodeLabelOptions,
  type CodeLabelEntity,
  type SelectOption,
} from '../../lib/entitySelectOptions';

export interface UseEntitySelectOptionsParams<T extends CodeLabelEntity> {
  /** Se definido, não faz fetch. */
  items?: readonly T[] | null;
  loadItems?: () => Promise<readonly T[]>;
  mapOptions?: (items: readonly T[]) => SelectOption[];
}

export function useEntitySelectOptions<
  T extends CodeLabelEntity = CodeLabelEntity,
>({
  items,
  loadItems,
  mapOptions = buildCodeLabelOptions,
}: UseEntitySelectOptionsParams<T>): {
  options: SelectOption[];
  loading: boolean;
} {
  const loadOptions = items == null;
  const [loadedItems, setLoadedItems] = useState<readonly T[]>([]);
  const [loading, setLoading] = useState(loadOptions);

  useEffect(() => {
    if (!loadOptions || !loadItems) return undefined;

    let active = true;

    async function load(loader: () => Promise<readonly T[]>) {
      setLoading(true);
      try {
        const list = await loader();
        if (active) setLoadedItems(list);
      } catch {
        if (active) setLoadedItems([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    load(loadItems);
    return () => {
      active = false;
    };
  }, [loadOptions, loadItems]);

  const options = useMemo(
    () => mapOptions(loadOptions ? loadedItems : (items ?? [])),
    [loadOptions, loadedItems, items, mapOptions],
  );

  return { options, loading: loadOptions && loading };
}
