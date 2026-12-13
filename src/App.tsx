import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ToastContainer } from './components/ui/Badges';
import { AdminLayout } from './components/layout/AdminLayout';
import { OperatorLayout } from './components/layout/OperatorLayout';
import { LoginEntryPage } from './pages/LoginEntryPage';
import { AdminGate } from './components/auth/AdminGate';

// Lazy-loaded pages (Code-splitting por rota)
const DashboardPage = lazy(() =>
  import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const WorkOrdersListPage = lazy(() =>
  import('./pages/admin/WorkOrdersListPage').then((m) => ({ default: m.WorkOrdersListPage }))
);
const WorkOrderFormPage = lazy(() =>
  import('./pages/admin/WorkOrderFormPage').then((m) => ({ default: m.WorkOrderFormPage }))
);
const WorkOrderDetailPage = lazy(() =>
  import('./pages/admin/WorkOrderDetailPage').then((m) => ({ default: m.WorkOrderDetailPage }))
);
const TimeLogsAdminPage = lazy(() =>
  import('./pages/admin/TimeLogsAdminPage').then((m) => ({ default: m.TimeLogsAdminPage }))
);
const FinancialPage = lazy(() =>
  import('./pages/admin/FinancialPage').then((m) => ({ default: m.FinancialPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/admin/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const HRPage = lazy(() =>
  import('./pages/admin/HRPage').then((m) => ({ default: m.HRPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/admin/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const CadastrosPage = lazy(() =>
  import('./pages/admin/CadastrosPage').then((m) => ({ default: m.CadastrosPage }))
);
const MachinesPage = lazy(() =>
  import('./pages/admin/MachinesPage').then((m) => ({ default: m.MachinesPage }))
);
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const OperatorOrderPage = lazy(() => import('./pages/operator/OperatorOrderPage').then(m => ({ default: m.OperatorOrderPage })));

const OperatorDashboardPage = lazy(() =>
  import('./pages/operator/OperatorDashboardPage').then((m) => ({
    default: m.OperatorDashboardPage,
  }))
);
const OperatorExecutePage = lazy(() =>
  import('./pages/operator/OperatorExecutePage').then((m) => ({ default: m.OperatorExecutePage }))
);
const OperatorHistoryPage = lazy(() =>
  import('./pages/operator/OperatorHistoryPage').then((m) => ({ default: m.OperatorHistoryPage }))
);

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center py-16 text-xs font-semibold text-slate-500">
    Carregando módulo...
  </div>
);

const AppRoutes: React.FC = () => {
  const { toasts, removeToast } = useApp();

  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Tela de Entrada Unificada na Raiz */}
          <Route path="/" element={<LoginEntryPage />} />

          {/* Ambiente do Colaborador (Tablet & Mobile) — /colaborador */}
          <Route path="/colaborador" element={<OperatorLayout />}>
            <Route index element={<OperatorDashboardPage />} />
            <Route path="executar/:osId/:partId/:opId" element={<OperatorExecutePage />} />
            <Route path="ordens/:osId/:partId?" element={<OperatorOrderPage />} />
            <Route path="historico" element={<OperatorHistoryPage />} />
          </Route>

          {/* Compatibilidade de rota antiga /operador -> /colaborador */}
          <Route path="/operador/*" element={<Navigate to="/colaborador" replace />} />

          {/* Ambiente Administrativo — /admin */}
          <Route path="/admin" element={<AdminGate />}>
            <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="ordens-servico" element={<WorkOrdersListPage />} />
            <Route path="ordens-servico/nova" element={<WorkOrderFormPage />} />
            <Route path="ordens-servico/:id" element={<WorkOrderDetailPage />} />
            <Route path="ordens-servico/:id/editar" element={<WorkOrderFormPage />} />
            <Route path="apontamentos" element={<TimeLogsAdminPage />} />
            <Route path="maquinas" element={<MachinesPage />} />
            <Route path="financeiro" element={<FinancialPage />} />
            <Route path="estoque" element={<InventoryPage />} />
            <Route path="rh" element={<HRPage />} />
            <Route path="relatorios" element={<ReportsPage />} />
            <Route path="cadastros" element={<CadastrosPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            </Route>
          </Route>

          {/* Fallback para entrada */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
