import type {
  DashboardAlert,
  FinanceSummaryResponse,
  Product,
  StockStatus,
} from '@estoque/contracts';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ProductCard from '../../../../shared/ui/common/ProductCard/ProductCard';
import StockStatusChip from '../../../../shared/ui/common/StockStatusChip/StockStatusChip';
import EmptyState from '../../../../shared/ui/common/EmptyState/EmptyState';
import NotificationCard from '../../../notifications/components/NotificationCard/NotificationCard';
import { useAuth } from '../../../../shared/session/AuthContext';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { useNotificationActions } from '../../../notifications/hooks/useNotificationActions';
import { errorMessage } from '../../../../shared/api-client';
import { getDashboardStats } from '../../api/dashboard';
import { getFinanceSummary } from '../../../../shared/api/finance';
import { formatMoney } from '../../../../shared/lib/money';
import { isNotificationNavigable } from '../../../notifications/lib/resolveNotificationDestination';
import { useOnline } from '../../../../shared/offline/useOffline';
import {
  pageLoadingBoxSx,
  pageHeaderSubtitleSx,
} from '../../../../shared/ui/styles/pageStyles';
import { DASHBOARD_PAGE_COPY } from './dashboardPageCopy';
import { DASHBOARD_PAGE_CONFIG } from './dashboardPageConfig';
import {
  pageStackSpacing,
  headerRowSx,
  headerTextSx,
  statsRowSpacing,
  statsRowDirection,
  statsRowSx,
  statCardSx,
  statCardContentSx,
  statValueSx,
  assistantCardContentSx,
  assistantCardCtaLabelSx,
  assistantCardCtaSx,
  assistantCardDescriptionSx,
  assistantCardIconSx,
  assistantCardSx,
  assistantCardTextSx,
  assistantCardTitleRowSx,
  monthSpendCardSx,
  monthSpendContentSx,
  criticalListSpacing,
  alertsListSpacing,
  sectionTitleIconSx,
  sectionTitleRowSx,
  sectionTitleTextSx,
} from './DashboardPage.styled';

interface StatCardProps {
  status: StockStatus;
  value: number;
  onClick: () => void;
  ariaLabel: string;
}

function StatCard({ status, value, onClick, ariaLabel }: StatCardProps) {
  return (
    <Card sx={statCardSx} variant="outlined">
      <CardActionArea
        onClick={onClick}
        aria-label={ariaLabel}
        sx={{ height: '100%' }}
      >
        <CardContent sx={statCardContentSx}>
          <StockStatusChip status={status} />
          <Typography
            variant="h4"
            fontWeight={800}
            color="text.primary"
            sx={statValueSx}
          >
            {value}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { error } = useAppSnackbar();
  const online = useOnline();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Record<StockStatus, number>>({
    ok: 0,
    low: 0,
    out: 0,
  });
  const [criticalProducts, setCriticalProducts] = useState<Product[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<DashboardAlert[]>([]);
  const [monthSpend, setMonthSpend] = useState<
    FinanceSummaryResponse['month'] | null
  >(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { stockStatus, paths, locale } = DASHBOARD_PAGE_CONFIG;

  const load = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [data, finance] = await Promise.all([
          getDashboardStats(),
          getFinanceSummary().catch(() => null),
        ]);
        setStats({
          ok: data.stats.ok,
          low: data.stats.low,
          out: data.stats.out,
        });
        setCriticalProducts(data.criticalProducts);
        setRecentAlerts(data.recentAlerts);
        setMonthSpend(finance?.month || null);
      } catch (err) {
        error(errorMessage(err, DASHBOARD_PAGE_COPY.loadError));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [error],
  );

  const { markRead, openNotification } = useNotificationActions({
    onAfterMarkRead: () => load({ silent: true }),
    markReadSuccessMessage: DASHBOARD_PAGE_COPY.markReadSuccess,
    markReadErrorMessage: DASHBOARD_PAGE_COPY.markReadError,
  });

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (alert: DashboardAlert) => {
    setBusyId(alert.id);
    try {
      await markRead(alert);
    } finally {
      setBusyId(null);
    }
  };

  const handleBuy = () => {
    if (!online) {
      error(DASHBOARD_PAGE_COPY.buyOffline);
      return;
    }
    navigate(paths.intake);
  };

  if (loading) {
    return (
      <Box sx={pageLoadingBoxSx}>
        <CircularProgress />
      </Box>
    );
  }

  const firstName =
    user?.name?.split(' ')[0] || DASHBOARD_PAGE_COPY.greetingFallback;

  return (
    <Stack spacing={pageStackSpacing}>
      <Box sx={headerRowSx}>
        <Box sx={headerTextSx}>
          <Typography variant="h5">Olá, {firstName}</Typography>
          <Typography sx={pageHeaderSubtitleSx}>
            {DASHBOARD_PAGE_COPY.subtitle}
          </Typography>
        </Box>
      </Box>

      {!online ? (
        <Alert severity="warning">{DASHBOARD_PAGE_COPY.buyOffline}</Alert>
      ) : null}

      <Button
        variant="contained"
        size="large"
        startIcon={<QrCodeScannerOutlinedIcon />}
        onClick={handleBuy}
        sx={{ minHeight: 52, borderRadius: 3 }}
      >
        {DASHBOARD_PAGE_COPY.ctaBuy}
      </Button>
      <Typography variant="body2" color="text.secondary" sx={{ mt: -1.5 }}>
        {DASHBOARD_PAGE_COPY.ctaBuyHint}
      </Typography>

      <Box>
        <Box sx={sectionTitleRowSx}>
          <WarningAmberOutlinedIcon sx={sectionTitleIconSx} aria-hidden />
          <Typography variant="h6" sx={sectionTitleTextSx}>
            {DASHBOARD_PAGE_COPY.attentionTitle}
          </Typography>
        </Box>
        {criticalProducts.length === 0 ? (
          <EmptyState
            size="sm"
            icon={CheckCircleOutlineIcon}
            title={DASHBOARD_PAGE_COPY.nothingUrgentTitle}
            description={DASHBOARD_PAGE_COPY.nothingUrgentDescription}
          />
        ) : (
          <Stack spacing={criticalListSpacing}>
            {criticalProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </Stack>
        )}
      </Box>

      <Stack
        direction={statsRowDirection}
        spacing={statsRowSpacing}
        sx={statsRowSx}
      >
        <StatCard
          status={stockStatus.ok}
          value={stats.ok}
          ariaLabel={DASHBOARD_PAGE_COPY.statOkAria}
          onClick={() => navigate(`${paths.products}?status=${stockStatus.ok}`)}
        />
        <StatCard
          status={stockStatus.low}
          value={stats.low}
          ariaLabel={DASHBOARD_PAGE_COPY.statLowAria}
          onClick={() =>
            navigate(`${paths.products}?status=${stockStatus.low}`)
          }
        />
        <StatCard
          status={stockStatus.out}
          value={stats.out}
          ariaLabel={DASHBOARD_PAGE_COPY.statOutAria}
          onClick={() =>
            navigate(`${paths.products}?status=${stockStatus.out}`)
          }
        />
      </Stack>

      {recentAlerts.length > 0 ? (
        <Box>
          <Box sx={sectionTitleRowSx}>
            <NotificationsNoneOutlinedIcon
              sx={sectionTitleIconSx}
              aria-hidden
            />
            <Typography variant="h6" sx={sectionTitleTextSx}>
              {DASHBOARD_PAGE_COPY.alertsTitle}
            </Typography>
          </Box>
          <Stack spacing={alertsListSpacing}>
            {recentAlerts.map((alert) => {
              const navigable = isNotificationNavigable(alert);
              return (
                <NotificationCard
                  key={alert.id}
                  notification={alert}
                  locale={locale}
                  busy={busyId === alert.id}
                  onMarkRead={() => handleMarkRead(alert)}
                  onNavigate={
                    navigable ? () => openNotification(alert) : undefined
                  }
                />
              );
            })}
          </Stack>
        </Box>
      ) : null}

      <Card sx={monthSpendCardSx} variant="outlined">
        <CardActionArea onClick={() => navigate(paths.finance)}>
          <CardContent sx={monthSpendContentSx}>
            <Box>
              <Typography variant="body2" color="text.secondary">
                {DASHBOARD_PAGE_COPY.monthlySpendTitle}
              </Typography>
              <Typography variant="h5" fontWeight={800} mt={0.5}>
                {monthSpend ? formatMoney(monthSpend.total) : formatMoney(0)}
              </Typography>
              {!monthSpend?.count ? (
                <Typography variant="caption" color="text.secondary">
                  {DASHBOARD_PAGE_COPY.monthlySpendEmpty}
                </Typography>
              ) : null}
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'primary.main',
              }}
            >
              <Typography variant="body2" fontWeight={700}>
                {DASHBOARD_PAGE_COPY.monthlySpendCta}
              </Typography>
              <ChevronRightIcon fontSize="small" />
            </Box>
          </CardContent>
        </CardActionArea>
      </Card>

      <Card sx={assistantCardSx} variant="outlined">
        <CardActionArea onClick={() => navigate(paths.chat)}>
          <CardContent sx={assistantCardContentSx}>
            <Box sx={assistantCardTextSx}>
              <Box sx={assistantCardTitleRowSx}>
                <ChatOutlinedIcon sx={assistantCardIconSx} />
                <Typography variant="body2" color="text.secondary">
                  {DASHBOARD_PAGE_COPY.assistantTitle}
                </Typography>
              </Box>
              <Typography sx={assistantCardDescriptionSx}>
                {DASHBOARD_PAGE_COPY.assistantDescription}
              </Typography>
            </Box>
            <Box sx={assistantCardCtaSx}>
              <Typography variant="body2" sx={assistantCardCtaLabelSx}>
                {DASHBOARD_PAGE_COPY.assistantCta}
              </Typography>
              <ChevronRightIcon fontSize="small" />
            </Box>
          </CardContent>
        </CardActionArea>
      </Card>
    </Stack>
  );
}
