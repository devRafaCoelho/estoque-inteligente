import type { Product } from '@estoque/contracts';
import { useEffect, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { listProducts } from '../../../../shared/api/catalog';
import { openLocalStockOutDraft } from '../../../../shared/api/inventory';
import { errorMessage } from '../../../../shared/api-client';
import { formatQuantity } from '../../../../shared/lib/unitLabels';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import { OFFLINE_PICKER_COPY as COPY } from './offlineStockOutPickerCopy';

interface Props {
  onCreated: (id: string) => void;
}

/** Monta uma baixa sem o interpretador de texto da API. */
export default function OfflineStockOutPicker({ onCreated }: Props) {
  const { error } = useAppSnackbar();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [selected, setSelected] = useState<Product[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    listProducts()
      .then(
        (data) => data.products.filter((p) => p.quantity > 0),
        () => [],
      )
      .then((available) => {
        if (active) setProducts(available);
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async () => {
    setCreating(true);
    try {
      const draft = await openLocalStockOutDraft({
        source: 'manual',
        items: selected.map((p) => ({
          productId: p.id,
          quantity: Math.min(1, p.quantity),
        })),
      });
      onCreated(draft.id);
    } catch (err) {
      error(errorMessage(err, COPY.createError));
      setCreating(false);
    }
  };

  if (products === null) return null;
  if (!products.length) {
    return <Typography color="text.secondary">{COPY.empty}</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Autocomplete
        multiple
        disableCloseOnSelect
        options={products}
        value={selected}
        onChange={(_, next) => setSelected(next)}
        getOptionLabel={(p) => p.name}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        noOptionsText={COPY.noOptions}
        renderOption={({ key, ...props }, p) => (
          <li key={key} {...props}>
            {p.name} · {formatQuantity(p.quantity, p.unit)}
          </li>
        )}
        renderInput={(params) => <TextField {...params} label={COPY.label} />}
      />
      <LoadingButton
        variant="contained"
        size="large"
        loading={creating}
        disabled={!selected.length}
        onClick={submit}
      >
        {COPY.submit}
      </LoadingButton>
    </Stack>
  );
}
