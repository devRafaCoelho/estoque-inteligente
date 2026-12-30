import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layout/AppLayout/AppLayout';
import { PrivateRoute, PublicRoute } from './AuthSessionGuard/AuthSessionGuard';
import LoginPage from '../features/account/pages/LoginPage/LoginPage';
import RegisterPage from '../features/account/pages/RegisterPage/RegisterPage';
import ForgotPasswordPage from '../features/account/pages/ForgotPasswordPage/ForgotPasswordPage';
import ResetPasswordPage from '../features/account/pages/ResetPasswordPage/ResetPasswordPage';
import DashboardPage from '../features/dashboard/pages/DashboardPage/DashboardPage';
import ProductListPage from '../features/catalog/pages/ProductListPage/ProductListPage';
import ProductDetailPage from '../features/catalog/pages/ProductDetailPage/ProductDetailPage';
import ProductCreatePage from '../features/catalog/pages/ProductCreatePage/ProductCreatePage';
import MyAccountPage from '../features/account/pages/MyAccountPage/MyAccountPage';
import HouseholdInviteAcceptPage from '../features/account/pages/HouseholdInviteAcceptPage/HouseholdInviteAcceptPage';
import IntakePage from '../features/inventory/pages/IntakePage/IntakePage';
import IntakePreviewPage from '../features/inventory/pages/IntakePreviewPage/IntakePreviewPage';
import StockOutPage from '../features/inventory/pages/StockOutPage/StockOutPage';
import StockOutPreviewPage from '../features/inventory/pages/StockOutPreviewPage/StockOutPreviewPage';
import ShoppingListPage from '../features/shopping/pages/ShoppingListPage/ShoppingListPage';
import SharedShoppingListPage from '../features/shopping/pages/SharedShoppingListPage/SharedShoppingListPage';
import NotificationsPage from '../features/notifications/pages/NotificationsPage/NotificationsPage';
import FinancePage from '../features/finance/pages/FinancePage/FinancePage';
import ChatPage from '../features/assistant/pages/ChatPage/ChatPage';
import NotFoundPage from './pages/NotFoundPage/NotFoundPage';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
        <Route path="/resetar-senha" element={<ResetPasswordPage />} />
      </Route>

      {/* Público: lista compartilhada (sem login, sem redirecionar autenticados) */}
      <Route
        path="/lista-compartilhada/:token"
        element={<SharedShoppingListPage />}
      />

      <Route element={<PrivateRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/entrada" element={<IntakePage />} />
          <Route path="/entrada/:id/preview" element={<IntakePreviewPage />} />
          <Route path="/baixa" element={<StockOutPage />} />
          <Route path="/baixa/:id/preview" element={<StockOutPreviewPage />} />
          <Route path="/lista-compras" element={<ShoppingListPage />} />
          <Route path="/financeiro" element={<FinancePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/notificacoes" element={<NotificationsPage />} />
          <Route path="/produtos" element={<ProductListPage />} />
          <Route path="/produtos/novo" element={<ProductCreatePage />} />
          <Route path="/produtos/:id" element={<ProductDetailPage />} />
          <Route path="/minha-conta" element={<MyAccountPage />} />
          <Route
            path="/conta-familiar/convite"
            element={<HouseholdInviteAcceptPage />}
          />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
