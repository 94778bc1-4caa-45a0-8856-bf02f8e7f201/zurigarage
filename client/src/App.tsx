import React, { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { I18nProvider } from "./lib/i18n";
import DashboardLayout from "./components/DashboardLayout";
import { DashboardLayoutSkeleton } from "./components/DashboardLayoutSkeleton";
import CookieBanner from "./components/CookieBanner";

// ── Static imports: public pages loaded immediately ──
import Home from "./pages/Home";
import BookingPage from "./pages/BookingPage";
import StaffLogin from "./pages/StaffLogin";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import CancelBooking from "./pages/CancelBooking";
import PrivacyPolicy from "./pages/PrivacyPolicy";

// ── Lazy imports: dashboard pages loaded on demand ──
const AdminDashboard = React.lazy(() => import("./pages/AdminDashboard"));
const AdminSettings = React.lazy(() => import("./pages/AdminSettings"));
const AdminStorage = React.lazy(() => import("./pages/AdminStorage"));
const AdminUsers = React.lazy(() => import("./pages/AdminUsers"));
const AdminCustomers = React.lazy(() => import("./pages/AdminCustomers"));
const AdminTemplates = React.lazy(() => import("./pages/AdminTemplates"));
const AdminActivityLog = React.lazy(() => import("./pages/AdminActivityLog"));
const AdminCampaigns = React.lazy(() => import("./pages/AdminCampaigns"));
const AdminRelaOrders = React.lazy(() => import("./pages/AdminRelaOrders"));
const AdminIncaStatus = React.lazy(() => import("./pages/AdminIncaStatus"));
const AdminVehicles = React.lazy(() => import("./pages/AdminVehicles"));
const AdminQuotations = React.lazy(() => import("./pages/AdminQuotations"));
const AdminWorkOrders = React.lazy(() => import("./pages/AdminWorkOrders"));
const AdminInvoices = React.lazy(() => import("./pages/AdminInvoices"));
const TimeTracking = React.lazy(() => import("./pages/TimeTracking"));
const Inventory = React.lazy(() => import("./pages/Inventory"));
const WorkshopPlanner = React.lazy(() => import("./pages/WorkshopPlanner"));
const SupplierHub = React.lazy(() => import("./pages/SupplierHub"));
const PartsSearch = React.lazy(() => import("./pages/PartsSearch"));
const Debtors = React.lazy(() => import("./pages/Debtors"));
const POS = React.lazy(() => import("./pages/POS"));
const Finance = React.lazy(() => import("./pages/Finance"));
const Parking = React.lazy(() => import("./pages/Parking"));
const SecurityDashboard = React.lazy(() => import("./pages/SecurityDashboard"));
const BankAccounts = React.lazy(() => import("./pages/BankAccounts"));
const AttendancePage = React.lazy(() => import("./pages/AttendancePage"));
const EfficiencyDashboard = React.lazy(() => import("./pages/EfficiencyDashboard"));
const ShiftPlanning = React.lazy(() => import("./pages/ShiftPlanning"));
const BankImport = React.lazy(() => import("./pages/BankImport"));
const SalaryPage = React.lazy(() => import("./pages/SalaryPage"));
const DunningPage = React.lazy(() => import("./pages/DunningPage"));
const VacationPage = React.lazy(() => import("./pages/VacationPage"));
const ServiceCatalog = React.lazy(() => import("./pages/ServiceCatalog"));
const MonthlyReportPage = React.lazy(() => import("./pages/MonthlyReportPage"));
const ScanCenter = React.lazy(() => import("./pages/ScanCenter"));

// ── Lazy imports: public detail pages (rarely visited) ──
const InviteRegister = React.lazy(() => import("./pages/InviteRegister"));
const InviteInvalid = React.lazy(() => import("./pages/InviteInvalid"));
const InvoicePayment = React.lazy(() => import("./pages/InvoicePayment"));
const QuotationAccept = React.lazy(() => import("./pages/QuotationAccept"));
const WorkOrderSheet = React.lazy(() => import("./pages/WorkOrderSheet"));
const CustomerPortal = React.lazy(() => import("./pages/CustomerPortal"));

// ── Loading fallback for lazy-loaded pages ──
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Laden...</p>
      </div>
    </div>
  );
}

function AdminRoute({ component: Component }: { component: React.LazyExoticComponent<React.ComponentType<any>> | React.ComponentType }) {
  return (
    <DashboardLayout>
      <Suspense fallback={<PageLoader />}>
        <Component />
      </Suspense>
    </DashboardLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      {/* Booking page - public */}
      <Route path="/termine" component={BookingPage} />
      {/* Customer self-service cancellation */}
      <Route path="/termine/stornieren/:token" component={CancelBooking} />
      {/* Staff login - password-based */}
      <Route path="/termine/login" component={StaffLogin} />
      <Route path="/termine/passwort-vergessen" component={ForgotPassword} />
      <Route path="/termine/passwort-reset" component={ResetPassword} />
      {/* Admin dashboard */}
      <Route path="/termine/dashboard">
        <AdminRoute component={AdminDashboard} />
      </Route>
      <Route path="/termine/dashboard/settings">
        <AdminRoute component={AdminSettings} />
      </Route>
      <Route path="/termine/dashboard/storage">
        <AdminRoute component={AdminStorage} />
      </Route>
      <Route path="/termine/dashboard/customers">
        <AdminRoute component={AdminCustomers} />
      </Route>
      <Route path="/termine/dashboard/templates">
        <AdminRoute component={AdminTemplates} />
      </Route>
      <Route path="/termine/dashboard/users">
        <AdminRoute component={AdminUsers} />
      </Route>
      <Route path="/termine/dashboard/activity">
        <AdminRoute component={AdminActivityLog} />
      </Route>
      <Route path="/termine/dashboard/campaigns">
        <AdminRoute component={AdminCampaigns} />
      </Route>
      <Route path="/termine/dashboard/rela-orders">
        <AdminRoute component={AdminRelaOrders} />
      </Route>
      <Route path="/termine/dashboard/inca-status">
        <AdminRoute component={AdminIncaStatus} />
      </Route>
      {/* DMS Module */}
      <Route path="/termine/dashboard/vehicles">
        <AdminRoute component={AdminVehicles} />
      </Route>
      <Route path="/termine/dashboard/quotations">
        <AdminRoute component={AdminQuotations} />
      </Route>
      <Route path="/termine/dashboard/work-orders">
        <AdminRoute component={AdminWorkOrders} />
      </Route>
      <Route path="/termine/dashboard/invoices">
        <AdminRoute component={AdminInvoices} />
      </Route>
      <Route path="/termine/dashboard/scans">
        <AdminRoute component={ScanCenter} />
      </Route>
      <Route path="/termine/dashboard/scans/manual">
        <AdminRoute component={ScanCenter} />
      </Route>
      <Route path="/termine/dashboard/scans/archive">
        <AdminRoute component={ScanCenter} />
      </Route>
      <Route path="/termine/dashboard/scans/reporting">
        <AdminRoute component={ScanCenter} />
      </Route>
      <Route path="/termine/dashboard/time-tracking">
        <AdminRoute component={TimeTracking} />
      </Route>
      <Route path="/termine/dashboard/inventory">
        <AdminRoute component={Inventory} />
      </Route>
      <Route path="/termine/dashboard/workshop-planner">
        <AdminRoute component={WorkshopPlanner} />
      </Route>
      <Route path="/termine/dashboard/suppliers">
        <AdminRoute component={SupplierHub} />
      </Route>
      <Route path="/termine/dashboard/parts-search">
        <AdminRoute component={PartsSearch} />
      </Route>
      <Route path="/termine/dashboard/debtors">
        <AdminRoute component={Debtors} />
      </Route>
      <Route path="/termine/dashboard/pos">
        <AdminRoute component={POS} />
      </Route>
      <Route path="/termine/dashboard/finance">
        <AdminRoute component={Finance} />
      </Route>
      <Route path="/termine/dashboard/parking">
        <AdminRoute component={Parking} />
      </Route>
      {/* Security & Administration */}
      <Route path="/termine/dashboard/security">
        <AdminRoute component={SecurityDashboard} />
      </Route>
      <Route path="/termine/dashboard/bank-accounts">
        <AdminRoute component={BankAccounts} />
      </Route>
      <Route path="/termine/dashboard/efficiency">
        <AdminRoute component={EfficiencyDashboard} />
      </Route>
      <Route path="/termine/dashboard/shift-planning">
        <AdminRoute component={ShiftPlanning} />
      </Route>
      <Route path="/termine/dashboard/attendance">
        <AdminRoute component={AttendancePage} />
      </Route>
      <Route path="/termine/dashboard/bank-import">
        <AdminRoute component={BankImport} />
      </Route>
      <Route path="/termine/dashboard/lohnabrechnung">
        <AdminRoute component={SalaryPage} />
      </Route>
      <Route path="/termine/dashboard/mahnwesen">
        <AdminRoute component={DunningPage} />
      </Route>
      <Route path="/termine/dashboard/ferienplanung">
        <AdminRoute component={VacationPage} />
      </Route>
      <Route path="/termine/dashboard/monatsabschluss">
        <AdminRoute component={MonthlyReportPage} />
      </Route>
      <Route path="/termine/dashboard/stammdaten">
        <AdminRoute component={ServiceCatalog} />
      </Route>
      {/* Work order sheet with QR code (printable) */}
      <Route path="/termine/auftragsblatt/:id">
        <Suspense fallback={<PageLoader />}>
          <WorkOrderSheet />
        </Suspense>
      </Route>
      {/* Public invoice payment page */}
      <Route path="/rechnung/:token">
        <Suspense fallback={<PageLoader />}>
          <InvoicePayment />
        </Suspense>
      </Route>
      {/* Public quotation acceptance */}
      <Route path="/offerte/:token">
        <Suspense fallback={<PageLoader />}>
          <QuotationAccept />
        </Suspense>
      </Route>
      {/* Customer Portal (public) */}
      <Route path="/kunden-portal">
        <Suspense fallback={<PageLoader />}>
          <CustomerPortal />
        </Suspense>
      </Route>
      {/* Invitation routes */}
      <Route path="/termine/einladung/:token">
        <Suspense fallback={<PageLoader />}>
          <InviteRegister />
        </Suspense>
      </Route>
      <Route path="/termine/einladung-ungueltig">
        <Suspense fallback={<PageLoader />}>
          <InviteInvalid />
        </Suspense>
      </Route>
      {/* Privacy Policy */}
      <Route path="/datenschutz" component={PrivacyPolicy} />
      <Route path="/buchen" component={BookingPage} />
      <Route path="/admin">
        <AdminRoute component={AdminDashboard} />
      </Route>
      <Route path="/admin/settings">
        <AdminRoute component={AdminSettings} />
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <I18nProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
            <CookieBanner />
          </TooltipProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
