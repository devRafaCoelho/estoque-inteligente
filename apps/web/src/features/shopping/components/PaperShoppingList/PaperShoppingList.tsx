import type { SharedShoppingItem } from '@estoque/contracts';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { formatQuantity } from '../../../../shared/lib/unitLabels';
import { PAPER_SHOPPING_LIST_COPY } from './paperShoppingListCopy';
import {
  paperCheckboxSx,
  paperDeleteSx,
  paperEmptySx,
  paperItemRowSx,
  paperItemTextSx,
  paperRootSx,
  paperTitleSx,
} from './PaperShoppingList.styled';

type PaperItem = Pick<
  SharedShoppingItem,
  'id' | 'name' | 'suggestedQty' | 'unit' | 'checked'
>;

export interface PaperShoppingListProps<T extends PaperItem> {
  items?: readonly T[] | null;
  onToggle?: (item: T) => void;
  onDelete?: (item: T) => void;
  busyId?: string | null;
  title?: string | null;
  /** Exibe o checkbox. */
  canToggle?: boolean;
  /** Exibe o botão de remover. */
  canDelete?: boolean;
}

/** Mesmos dados/ações do checklist, visual de papel manuscrito. */
export default function PaperShoppingList<T extends PaperItem>({
  items,
  onToggle,
  onDelete,
  busyId,
  title,
  canToggle = true,
  canDelete = true,
}: PaperShoppingListProps<T>) {
  return (
    <Box sx={paperRootSx}>
      <Typography sx={paperTitleSx}>
        {title || PAPER_SHOPPING_LIST_COPY.defaultTitle}
      </Typography>

      {!items?.length ? (
        <Typography sx={paperEmptySx}>
          {PAPER_SHOPPING_LIST_COPY.empty}
        </Typography>
      ) : (
        <Stack spacing={0.25}>
          {items.map((item) => (
            <Box key={item.id} sx={paperItemRowSx(item.checked)}>
              {canToggle ? (
                <Checkbox
                  checked={Boolean(item.checked)}
                  disabled={busyId === item.id || !onToggle}
                  onChange={() => onToggle?.(item)}
                  size="small"
                  sx={paperCheckboxSx}
                />
              ) : null}
              <Typography sx={paperItemTextSx(item.checked)}>
                {item.name}
                {item.suggestedQty != null
                  ? ` — ${formatQuantity(item.suggestedQty, item.unit)}`
                  : ''}
              </Typography>
              {canDelete ? (
                <IconButton
                  size="small"
                  aria-label={PAPER_SHOPPING_LIST_COPY.removeAria}
                  disabled={busyId === item.id || !onDelete}
                  onClick={() => onDelete?.(item)}
                  sx={paperDeleteSx}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              ) : null}
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}
