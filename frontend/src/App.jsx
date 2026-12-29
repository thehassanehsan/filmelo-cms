import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/AppLayout';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { HubPage } from './pages/worlds/HubPage';
import { BrandsMoved, ClientFile, WorkPage } from './pages/worlds/WorkPage';
import { CrewPage, PersonPage } from './pages/worlds/CrewPage';
import { ToastContainer } from './components/ui';

import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPages';

// Each page is its own small file, so the app opens fast
const page = (load, name) => lazy(() => load().then(m => ({ default: m[name] })));
const loadPlannerPage = () => import('./pages/PlannerPage');
const PlannerPage = page(loadPlannerPage, 'PlannerPage');
const loadTeamMapPage = () => import('./pages/admin/TeamMapPage');
const TeamMapPage = page(loadTeamMapPage, 'TeamMapPage');
const loadBrandMapPage = () => import('./pages/admin/BrandMapPage');
const BrandMapPage = page(loadBrandMapPage, 'BrandMapPage');
const loadPrivatePage = () => import('./pages/admin/PrivatePage');
const PrivatePage = page(loadPrivatePage, 'PrivatePage');
const loadTrelloPage = () => import('./pages/TrelloPage');
const TrelloPage = page(loadTrelloPage, 'TrelloPage');
const loadPostedPage = () => import('./pages/PostedPage');
const PostedPage = page(loadPostedPage, 'PostedPage');
const loadArchivePage = () => import('./pages/admin/ArchivePage');
const ArchivePage = page(loadArchivePage, 'ArchivePage');
const loadBrandPage = () => import('./pages/BrandPage');
const BrandPage = page(loadBrandPage, 'BrandPage');
const ShootsPage = page(() => import('./pages/ShootsPage'), 'ShootsPage');
const AdsPage = page(() => import('./pages/admin/AdsPage'), 'AdsPage');
const loadPostingPage = () => import('./pages/PostingPage');
const PostingPage = page(loadPostingPage, 'PostingPage');
const loadOrionPage = () => import('./pages/admin/OrionPage');
const OrionPage = page(loadOrionPage, 'OrionPage');
const loadSetupPage = () => import('./pages/SetupPage');
const SetupPage = page(loadSetupPage, 'SetupPage');
const loadGetAppPage = () => import('./pages/GetAppPage');
const GetAppPage = page(loadGetAppPage, 'GetAppPage');
const loadAdminDashboard = () => import('./pages/admin/AdminDashboard');
const AdminDashboard = page(loadAdminDashboard, 'AdminDashboard');
const loadClientsPage = () => import('./pages/admin/ClientsPage');
const ClientsPage = page(loadClientsPage, 'ClientsPage');
const loadProjectsPage = () => import('./pages/admin/ProjectsPage');
const ProjectsPage = page(loadProjectsPage, 'ProjectsPage');
const loadTasksPage = () => import('./pages/admin/TasksPage');
const TasksPage = page(loadTasksPage, 'TasksPage');
const loadReportsPage = () => import('./pages/admin/ReportsPage');
const ReportsPage = page(loadReportsPage, 'ReportsPage');
const loadInvoicesPage = () => import('./pages/admin/InvoicesPage');
const InvoicesPage = page(loadInvoicesPage, 'InvoicesPage');
const loadTeamPage = () => import('./pages/admin/TeamPage');
const TeamPage = page(loadTeamPage, 'TeamPage');
const loadActivityAndSettings = () => import('./pages/admin/ActivityAndSettings');
const ActivityPage = page(loadActivityAndSettings, 'ActivityPage');
const SettingsPage = page(loadActivityAndSettings, 'SettingsPage');
const loadProfessionalEarningsDashboard = () => import('./pages/admin/ProfessionalEarningsDashboard');
const ProfessionalEarningsDashboard = page(loadProfessionalEarningsDashboard, 'ProfessionalEarningsDashboard');
const loadExportPage = () => import('./pages/admin/ExportPage');
const ExportPage = page(loadExportPage, 'ExportPage');
const loadProfessionalPages = () => import('./pages/professional/ProfessionalPages');
const ProfessionalTasksPage = page(loadProfessionalPages, 'ProfessionalTasksPage');
const ProfessionalReportsPage = page(loadProfessionalPages, 'ProfessionalReportsPage');
const ProfessionalSettingsPage = page(loadProfessionalPages, 'ProfessionalSettingsPage');
const loadClientPages = () => import('./pages/client/ClientPages');
const loadCharacter = () => import('./pages/CharacterPage');
const CharacterPage = page(loadCharacter, 'CharacterPage');
const loadMusic = () => import('./pages/admin/MusicPage');
const MusicPage = page(loadMusic, 'MusicPage');
const FilmsPage = page(() => import('./pages/admin/FilmsPage'), 'FilmsPage');
const TrailPage = page(() => import('./pages/admin/TrailPage'), 'TrailPage');
const loadWorkDone = () => import('./pages/WorkDone');
const ClientWorkDone = page(loadWorkDone, 'ClientWorkDone');
const AdminWorkDone = page(loadWorkDone, 'AdminWorkDone');
const ClientDashboard = page(loadClientPages, 'ClientDashboard');
const ClientProjectsPage = page(loadClientPages, 'ClientProjectsPage');
const ClientReportsPage = page(loadClientPages, 'ClientReportsPage');
const ClientInvoicesPage = page(loadClientPages, 'ClientInvoicesPage');
const ClientSettingsPage = page(loadClientPages, 'ClientSettingsPage');
const ClientDeliverablesPage = page(loadClientPages, 'ClientDeliverablesPage');
const loadInbox = () => import('./pages/Inbox');
const Inbox = page(loadInbox, 'Inbox');
const loadDrivePage = () => import('./pages/DrivePage');
const DrivePage = page(loadDrivePage, 'DrivePage');
const loadDailyReportsPage = () => import('./pages/DailyReportsPage');
const DailyReportsPage = page(loadDailyReportsPage, 'DailyReportsPage');
const loadDeliverablesPage = () => import('./pages/DeliverablesPage');
const DeliverablesPage = page(loadDeliverablesPage, 'DeliverablesPage');
const loadSalesPipelinePage = () => import('./pages/SalesPipelinePage');
const SalesPipelinePage = page(loadSalesPipelinePage, 'SalesPipelinePage');
const loadAccountingPage = () => import('./pages/AccountingPage');
const AccountingPage = page(loadAccountingPage, 'AccountingPage');
const loadEarningsPage = () => import('./pages/EarningsPage');
const EarningsPage = page(loadEarningsPage, 'EarningsPage');
// Once the first page is up, fetch the rest quietly so every tap is instant
const ahead = () => [loadTrelloPage, loadPostedPage, loadPlannerPage, loadTeamMapPage, loadBrandMapPage, loadPrivatePage, loadBrandPage, loadPostingPage, loadOrionPage, loadSetupPage, loadGetAppPage, loadAdminDashboard, loadClientsPage, loadProjectsPage, loadTasksPage, loadReportsPage, loadInvoicesPage, loadTeamPage, loadActivityAndSettings, loadProfessionalEarningsDashboard, loadExportPage, loadProfessionalPages, loadClientPages, loadWorkDone, loadCharacter, loadMusic, loadInbox, loadDrivePage, loadDailyReportsPage, loadDeliverablesPage, loadSalesPipelinePage, loadAccountingPage, loadEarningsPage].reduce((p, load) => p.then(load).catch(() => {}), Promise.resolve());
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(ahead, 1200));

const PR = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner spinner-lg"/></div>;
  if (!user)   return <Navigate to="/login" replace/>;
  if (roles && !roles.includes(user.role)) {
    const r = user.role==='admin'?'/admin':user.role==='professional'?'/professional':'/client';
    return <Navigate to={r} replace/>;
  }
  return <AppLayout>{children}</AppLayout>;
};

const SuperOnly = ({ children }) => useAuth().user?.is_super ? children : <Navigate to="/admin" replace/>;

const Root = () => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner spinner-lg"/></div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role==='admin') return <Navigate to="/admin" replace/>;
  if (user.role==='professional') return <Navigate to="/professional" replace/>;
  return <Navigate to="/client" replace/>;
};

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
      <BrowserRouter>
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Root/>}/>
          <Route path="/login"           element={<LoginPage/>}/>
          <Route path="/register"        element={<RegisterPage/>}/>
          <Route path="/forgot-password" element={<ForgotPasswordPage/>}/>
          <Route path="/reset-password"  element={<ResetPasswordPage/>}/>

          <Route path="/setup"           element={<SetupPage/>}/>
          <Route path="/get-app"         element={<GetAppPage/>}/>

          {/* ── ADMIN ── */}
          <Route path="/admin" element={<PR roles={['admin']}><HubPage/></PR>}/>
          <Route path="/admin/today" element={<Navigate to="/admin" replace/>}/>
          <Route path="/admin/work" element={<PR roles={['admin']}><WorkPage/></PR>}/>
          <Route path="/admin/crew" element={<PR roles={['admin']}><CrewPage/></PR>}/>
          <Route path="/admin/work/:id" element={<PR roles={['admin']}><ClientFile/></PR>}/>
          <Route path="/admin/crew/:id" element={<PR roles={['admin']}><PersonPage/></PR>}/>
          <Route path="/admin/control" element={<Navigate to="/admin" replace/>}/>
          <Route path="/admin/planner"          element={<PR roles={['admin']}><PlannerPage/></PR>}/>
          <Route path="/admin/team-map"         element={<PR roles={['admin']}><TeamMapPage/></PR>}/>
          <Route path="/admin/brand-map"        element={<PR roles={['admin']}><BrandMapPage/></PR>}/>
          <Route path="/admin/private"          element={<PR roles={['admin']}><SuperOnly><PrivatePage/></SuperOnly></PR>}/>
          <Route path="/admin/orion"            element={<PR roles={['admin']}><SuperOnly><OrionPage/></SuperOnly></PR>}/>
          <Route path="/admin/trello"           element={<PR roles={['admin']}><TrelloPage/></PR>}/>
          <Route path="/admin/posted" element={<PR roles={['admin']}><PostedPage/></PR>}/>
          <Route path="/admin/videos" element={<Navigate to="/admin/posted" replace/>}/>
          <Route path="/admin/archive"          element={<PR roles={['admin']}><ArchivePage/></PR>}/>
          <Route path="/admin/shoots"           element={<PR roles={['admin']}><ShootsPage/></PR>}/>
          <Route path="/admin/ads"              element={<PR roles={['admin']}><AdsPage/></PR>}/>
          <Route path="/admin/posting"          element={<PR roles={['admin']}><PostingPage/></PR>}/>
          <Route path="/admin/brands"           element={<PR roles={['admin']}><BrandsMoved/></PR>}/>
          <Route path="/admin/brands/:id"       element={<PR roles={['admin']}><BrandPage/></PR>}/>
          <Route path="/admin/overview"         element={<PR roles={['admin']}><AdminDashboard/></PR>}/>
          <Route path="/admin/clients"          element={<PR roles={['admin']}><ClientsPage/></PR>}/>
          <Route path="/admin/projects"         element={<PR roles={['admin']}><ProjectsPage adminView={true}/></PR>}/>
          <Route path="/admin/tasks"            element={<PR roles={['admin']}><TasksPage role="admin"/></PR>}/>
          <Route path="/admin/reports"          element={<PR roles={['admin']}><ReportsPage/></PR>}/>
          <Route path="/admin/invoices"         element={<PR roles={['admin']}><InvoicesPage/></PR>}/>
          <Route path="/admin/team"             element={<PR roles={['admin']}><TeamPage/></PR>}/>
          <Route path="/admin/activity"         element={<PR roles={['admin']}><ActivityPage/></PR>}/>
          <Route path="/admin/settings"         element={<PR roles={['admin']}><SettingsPage/></PR>}/>
          <Route path="/admin/messages"         element={<PR roles={['admin']}><Inbox/></PR>}/>
          <Route path="/admin/teamchat"         element={<PR roles={['admin']}><Inbox/></PR>}/>
          <Route path="/admin/drive"            element={<PR roles={['admin']}><DrivePage/></PR>}/>
          <Route path="/admin/dailyreports"     element={<PR roles={['admin']}><DailyReportsPage/></PR>}/>
          <Route path="/admin/deliverables"     element={<PR roles={['admin']}><DeliverablesPage/></PR>}/>
          <Route path="/admin/sales"            element={<PR roles={['admin']}><SalesPipelinePage/></PR>}/>
          <Route path="/admin/accounting"       element={<PR roles={['admin']}><AccountingPage/></PR>}/>
          <Route path="/admin/earnings"         element={<PR roles={['admin']}><ProfessionalEarningsDashboard/></PR>}/>

          <Route path="/admin/more" element={<Navigate to="/admin/settings" replace/>}/>
          <Route path="/admin/export"       element={<PR roles={['admin']}><ExportPage/></PR>}/>

          {/* ── PROFESSIONAL ── */}
          <Route path="/professional" element={<PR roles={['professional','admin']}><HubPage/></PR>}/>
          <Route path="/professional/today" element={<Navigate to="/professional" replace/>}/>
          <Route path="/professional/work" element={<PR roles={['professional']}><WorkPage/></PR>}/>
          <Route path="/professional/crew" element={<Navigate to="/professional/tasks" replace/>}/>
          <Route path="/professional/planner"        element={<PR roles={['professional','admin']}><PlannerPage/></PR>}/>
          <Route path="/professional/trello"         element={<PR roles={['professional']}><TrelloPage/></PR>}/>
          <Route path="/professional/posted" element={<PR roles={['professional']}><PostedPage/></PR>}/>
          <Route path="/professional/videos" element={<Navigate to="/professional/posted" replace/>}/>
          <Route path="/professional/shoots"         element={<PR roles={['professional']}><ShootsPage/></PR>}/>
          <Route path="/professional/posting"        element={<PR roles={['professional']}><PostingPage/></PR>}/>
          <Route path="/professional/brands"         element={<PR roles={['professional']}><BrandsMoved/></PR>}/>
          <Route path="/professional/brands/:id"     element={<PR roles={['professional']}><BrandPage/></PR>}/>
          <Route path="/professional/projects" element={<Navigate to="/professional/trello" replace/>}/>
          <Route path="/professional/tasks"          element={<PR roles={['professional','admin']}><ProfessionalTasksPage/></PR>}/>
          <Route path="/professional/reports"        element={<PR roles={['professional','admin']}><ProfessionalReportsPage/></PR>}/>
          <Route path="/professional/settings"       element={<PR roles={['professional','admin']}><ProfessionalSettingsPage/></PR>}/>
          <Route path="/professional/messages"       element={<PR roles={['professional','admin']}><Inbox/></PR>}/>
          <Route path="/professional/teamchat"       element={<PR roles={['professional','admin']}><Inbox/></PR>}/>
          <Route path="/professional/drive"          element={<PR roles={['professional','admin']}><DrivePage/></PR>}/>
          <Route path="/professional/dailyreports"   element={<PR roles={['professional','admin']}><DailyReportsPage/></PR>}/>
          <Route path="/professional/deliverables"   element={<PR roles={['professional','admin']}><DeliverablesPage/></PR>}/>
          <Route path="/professional/earnings"       element={<PR roles={['professional','admin']}><EarningsPage/></PR>}/>

          {/* ── CLIENT — No Drive, No TeamChat, No financial amounts ── */}
          <Route path="/client"                element={<PR roles={['client','admin']}><ClientDashboard/></PR>}/>
          <Route path="/admin/character"      element={<PR roles={['admin']}><CharacterPage/></PR>}/>
          <Route path="/professional/character" element={<PR roles={['professional']}><CharacterPage/></PR>}/>
          <Route path="/admin/films"          element={<PR roles={['admin']}><FilmsPage/></PR>}/>
          <Route path="/admin/people/:id"     element={<PR roles={['admin']}><TrailPage/></PR>}/>
          <Route path="/admin/music"          element={<PR roles={['admin']}><MusicPage/></PR>}/>
          <Route path="/client/work-done"      element={<PR roles={['client']}><ClientWorkDone/></PR>}/>
          <Route path="/admin/work-done/:id"   element={<PR roles={['admin']}><AdminWorkDone/></PR>}/>
          <Route path="/client/projects"       element={<PR roles={['client','admin']}><ClientProjectsPage/></PR>}/>
          <Route path="/client/reports"        element={<PR roles={['client','admin']}><ClientReportsPage/></PR>}/>
          <Route path="/client/invoices"       element={<PR roles={['client','admin']}><ClientInvoicesPage/></PR>}/>
          <Route path="/client/settings"       element={<PR roles={['client','admin']}><ClientSettingsPage/></PR>}/>
          <Route path="/client/messages"       element={<PR roles={['client','admin']}><Inbox/></PR>}/>
          <Route path="/client/deliverables"   element={<PR roles={['client','admin']}><ClientDeliverablesPage/></PR>}/>

          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
        </Suspense>
        <ToastContainer/>
      </BrowserRouter>
      </WorkspaceProvider>
    </AuthProvider>
  );
}
