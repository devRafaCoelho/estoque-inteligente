import { useDataVersion } from '../../../../shared/api/offline';
import type { Product } from '@estoque/contracts';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import SearchOffOutlinedIcon from '@mui/icons-material/SearchOffOutlined';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../../shared/ui/common/EmptyState/EmptyState';
import SegmentedControl from '../../../../shared/ui/common/SegmentedControl/SegmentedControl';
import SearchTextField from '../../../../shared/ui/form/SearchTextField/SearchTextField';
import ProductCard from '../../../../shared/ui/common/ProductCard/ProductCard';
import { CATEGORY_LABELS } from '../../../../shared/lib/constants';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { errorMessage } from '../../../../shared/api-client';
import { listProducts } from '../../../../shared/api/catalog';
import {
  pageHeaderSubtitleSx,
  pageLoadingCompactSx,
} from '../../../../shared/ui/styles/pageStyles';
import { PRODUCT_LIST_CONFIG } from './productListConfig';
import { PRODUCT_LIST_COPY } from './productListCopy';
import {
  categoryFieldSx,
  pageStackSpacing,
  productListSpacing,
  searchFieldSx,
  searchRowSx,
} from './ProductListPage.styled';

const CATEGORY_ALL_VALUE = 'all';
const STATUS_VALUES = new Set<string>(
  PRODUCT_LIST_CONFIG.statusFilters
    .map((filter) => filter.value)
    .filter(Boolean),
);

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(
  ([value, label]) => ({
    value,
    label,
  }),
);

function resolveStatusParam(raw: string | null) {
  const value = String(raw || '').toLowerCase();
  return STATUS_VALUES.has(value) ? value : '';
}

export default function ProductListPage() {
  const { error } = useAppSnackbar();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(() =>
    resolveStatusParam(searchParams.get('status')),
  );
  const [category, setCategory] = useState(CATEGORY_ALL_VALUE);

  const dataVersion = useDataVersion();

  useEffect(() => {
    setStatus(resolveStatusParam(searchParams.get('status')));
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const data = await listProducts({
          status: status || undefined,
          category: category === CATEGORY_ALL_VALUE ? undefined : category,
        });
        if (active) setProducts(data.products || []);
      } catch (err) {
        if (active) {
          error(errorMessage(err, PRODUCT_LIST_COPY.listError));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [status, category, error, dataVersion]);

  const handleStatusChange = (next: string) => {
    const resolved = resolveStatusParam(next);
    setStatus(resolved);
    const params = new URLSearchParams(searchParams);
    if (resolved) params.set('status', resolved);
    else params.delete('status');
    setSearchParams(params, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;
    return products.filter((product) =>
      String(product.name || '')
        .toLowerCase()
        .includes(query),
    );
  }, [products, search]);

  const isFiltered = Boolean(
    search.trim() || status || category !== CATEGORY_ALL_VALUE,
  );
  const emptyContent = useMemo(
    () =>
      isFiltered
        ? {
            icon: SearchOffOutlinedIcon,
            title: PRODUCT_LIST_COPY.emptyFilteredTitle,
            description: PRODUCT_LIST_COPY.emptyFilteredDescription,
          }
        : {
            icon: Inventory2OutlinedIcon,
            title: PRODUCT_LIST_COPY.emptyDefaultTitle,
            description: PRODUCT_LIST_COPY.emptyDefaultDescription,
          },
    [isFiltered],
  );

  return (
    <Stack spacing={pageStackSpacing}>
      <Box>
        <Typography variant="h5">{PRODUCT_LIST_COPY.title}</Typography>
        <Typography variant="body2" sx={pageHeaderSubtitleSx}>
          {PRODUCT_LIST_COPY.subtitle}
        </Typography>
        <Button
          onClick={() => navigate('/baixa')}
          sx={{ mt: 1, px: 0, minHeight: 44 }}
        >
          {PRODUCT_LIST_COPY.multiItemStockOut}
        </Button>
      </Box>

      <Box sx={searchRowSx}>
        <SearchTextField
          placeholder={PRODUCT_LIST_COPY.searchPlaceholder}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={searchFieldSx}
        />
        <TextField
          select
          label={PRODUCT_LIST_COPY.categoryLabel}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          sx={categoryFieldSx}
        >
          <MenuItem value={CATEGORY_ALL_VALUE}>
            {PRODUCT_LIST_COPY.categoryAll}
          </MenuItem>
          {CATEGORY_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <SegmentedControl
        value={status}
        onChange={handleStatusChange}
        ariaLabel={PRODUCT_LIST_COPY.title}
        options={PRODUCT_LIST_CONFIG.statusFilters.map((filter) => ({
          value: filter.value,
          label: PRODUCT_LIST_COPY[filter.labelKey],
        }))}
      />

      {loading ? (
        <Box sx={pageLoadingCompactSx}>
          <CircularProgress />
        </Box>
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={emptyContent.icon}
          title={emptyContent.title}
          description={emptyContent.description}
        />
      ) : (
        <Stack spacing={productListSpacing}>
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}
