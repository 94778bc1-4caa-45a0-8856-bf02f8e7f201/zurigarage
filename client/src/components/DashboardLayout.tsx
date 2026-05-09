import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { getLoginUrl } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { LayoutDashboard, Settings, LogOut, PanelLeft, CircleDot, Warehouse, Users, Shield, Contact, FileText, ClipboardList, Megaphone, Truck, Server, Car, FileSignature, Wrench, Receipt, Clock, Package, CalendarRange, Link2, Landmark, CreditCard, BarChart3, ParkingSquare, ScanLine, Gauge, CalendarClock, Banknote, DollarSign, AlertTriangle, Palmtree, Search, FileSearch } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import { trpc } from "@/lib/trpc";
import { useI18n, type TranslationKey } from "@/lib/i18n";

type UserRole = "user" | "mitarbeiter" | "werkstatt" | "werkstattchef" | "hr" | "buchhalter" | "manager" | "admin" | "geschaeftsfuehrer";

const ROLE_KEYS: Record<UserRole, TranslationKey> = {
  geschaeftsfuehrer: "role.geschaeftsfuehrer",
  admin: "role.admin",
  manager: "role.manager",
  werkstattchef: "role.werkstattchef",
  hr: "role.hr",
  buchhalter: "role.buchhalter",
  werkstatt: "role.werkstatt",
  mitarbeiter: "role.mitarbeiter",
  user: "role.user",
};

const ROLE_COLORS: Record<UserRole, string> = {
  geschaeftsfuehrer: "bg-purple-500/10 text-purple-600",
  admin: "bg-red-500/10 text-red-600",
  manager: "bg-amber-500/10 text-amber-600",
  werkstattchef: "bg-orange-500/10 text-orange-600",
  hr: "bg-teal-500/10 text-teal-600",
  buchhalter: "bg-indigo-500/10 text-indigo-600",
  werkstatt: "bg-blue-500/10 text-blue-600",
  mitarbeiter: "bg-green-500/10 text-green-600",
  user: "bg-zinc-500/10 text-zinc-600",
};

interface MenuItem {
  icon: typeof LayoutDashboard;
  labelKey: TranslationKey;
  path: string;
  minRole: UserRole;
  permission?: string;
  groupKey?: TranslationKey;
}

const ROLE_HIERARCHY: Record<UserRole, number> = {
  user: 0,
  mitarbeiter: 1,
  werkstatt: 2,
  werkstattchef: 3,
  hr: 3,
  buchhalter: 3,
  manager: 3.5,
  admin: 4,
  geschaeftsfuehrer: 5,
};

function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}

const menuItems: MenuItem[] = [
  // Übersicht
  { icon: LayoutDashboard, labelKey: "sidebar.dashboard", path: "/termine/dashboard", minRole: "mitarbeiter", groupKey: "sidebar.group.overview" },
  { icon: ScanLine, labelKey: "sidebar.attendance", path: "/termine/dashboard/attendance", minRole: "mitarbeiter", groupKey: "sidebar.group.overview" },
  // Werkstatt
  { icon: Car, labelKey: "sidebar.vehicles", path: "/termine/dashboard/vehicles", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: FileSignature, labelKey: "sidebar.quotations", path: "/termine/dashboard/quotations", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: Wrench, labelKey: "sidebar.workOrders", path: "/termine/dashboard/work-orders", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: Receipt, labelKey: "sidebar.invoices", path: "/termine/dashboard/invoices", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: FileSearch, labelKey: "sidebar.scanCenter", path: "/termine/dashboard/scans", minRole: "mitarbeiter", permission: "scan_zentrale_verwalten", groupKey: "sidebar.group.workshop" },
  { icon: Clock, labelKey: "sidebar.timeTracking", path: "/termine/dashboard/time-tracking", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: Package, labelKey: "sidebar.inventory", path: "/termine/dashboard/inventory", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: ClipboardList, labelKey: "sidebar.serviceCatalog", path: "/termine/dashboard/stammdaten", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: CalendarRange, labelKey: "sidebar.workshopPlanner", path: "/termine/dashboard/workshop-planner", minRole: "mitarbeiter", groupKey: "sidebar.group.workshop" },
  { icon: Gauge, labelKey: "sidebar.efficiency", path: "/termine/dashboard/efficiency", minRole: "werkstattchef", groupKey: "sidebar.group.workshop" },
  { icon: CalendarClock, labelKey: "sidebar.shiftPlanning", path: "/termine/dashboard/shift-planning", minRole: "werkstattchef", groupKey: "sidebar.group.workshop" },
  { icon: Palmtree, labelKey: "sidebar.vacationPlanning", path: "/termine/dashboard/ferienplanung", minRole: "hr", permission: "ferien_einsehen", groupKey: "sidebar.group.workshop" },
  // Kunden & Lager
  { icon: Contact, labelKey: "sidebar.customers", path: "/termine/dashboard/customers", minRole: "mitarbeiter", groupKey: "sidebar.group.crm" },
  { icon: Warehouse, labelKey: "sidebar.storage", path: "/termine/dashboard/storage", minRole: "mitarbeiter", permission: "einlagerung_verwalten", groupKey: "sidebar.group.crm" },
  // Marketing
  { icon: FileText, labelKey: "sidebar.templates", path: "/termine/dashboard/templates", minRole: "mitarbeiter", permission: "vorlagen_verwalten", groupKey: "sidebar.group.marketing" },
  { icon: Megaphone, labelKey: "sidebar.campaigns", path: "/termine/dashboard/campaigns", minRole: "mitarbeiter", permission: "kampagnen_senden", groupKey: "sidebar.group.marketing" },
  // Schnittstellen
  { icon: Truck, labelKey: "sidebar.relaOrders", path: "/termine/dashboard/rela-orders", minRole: "werkstattchef", groupKey: "sidebar.group.integrations" },
  { icon: Server, labelKey: "sidebar.incaStatus", path: "/termine/dashboard/inca-status", minRole: "werkstattchef", groupKey: "sidebar.group.integrations" },
  { icon: Link2, labelKey: "sidebar.supplierHub", path: "/termine/dashboard/suppliers", minRole: "mitarbeiter", groupKey: "sidebar.group.integrations" },
  { icon: Search, labelKey: "sidebar.partsSearch", path: "/termine/dashboard/parts-search", minRole: "mitarbeiter", groupKey: "sidebar.group.integrations" },
  // Finanzen
  { icon: Landmark, labelKey: "sidebar.debtors", path: "/termine/dashboard/debtors", minRole: "buchhalter", permission: "debitoren_einsehen", groupKey: "sidebar.group.finance" },
  { icon: CreditCard, labelKey: "sidebar.pos", path: "/termine/dashboard/pos", minRole: "mitarbeiter", groupKey: "sidebar.group.finance" },
  { icon: BarChart3, labelKey: "sidebar.finance", path: "/termine/dashboard/finance", minRole: "buchhalter", permission: "finanzen_einsehen", groupKey: "sidebar.group.finance" },
  { icon: Banknote, labelKey: "sidebar.bankImport", path: "/termine/dashboard/bank-import", minRole: "buchhalter", permission: "bank_import", groupKey: "sidebar.group.finance" },
  { icon: DollarSign, labelKey: "sidebar.payroll", path: "/termine/dashboard/lohnabrechnung", minRole: "geschaeftsfuehrer", permission: "lohnabrechnung_einsehen", groupKey: "sidebar.group.finance" },
  { icon: AlertTriangle, labelKey: "sidebar.dunning", path: "/termine/dashboard/mahnwesen", minRole: "buchhalter", permission: "mahnwesen_einsehen", groupKey: "sidebar.group.finance" },
  { icon: BarChart3, labelKey: "sidebar.monthlyClose", path: "/termine/dashboard/monatsabschluss", minRole: "geschaeftsfuehrer", permission: "monatsabschluss_einsehen", groupKey: "sidebar.group.finance" },
  // Immobilien
  { icon: ParkingSquare, labelKey: "sidebar.parking", path: "/termine/dashboard/parking", minRole: "werkstattchef", groupKey: "sidebar.group.property" },
  // Sicherheit
  { icon: Shield, labelKey: "sidebar.security", path: "/termine/dashboard/security", minRole: "admin", groupKey: "sidebar.group.security" },
  { icon: Landmark, labelKey: "sidebar.bankAccounts", path: "/termine/dashboard/bank-accounts", minRole: "geschaeftsfuehrer", groupKey: "sidebar.group.security" },
  // System
  { icon: ClipboardList, labelKey: "sidebar.activity", path: "/termine/dashboard/activity", minRole: "werkstattchef", groupKey: "sidebar.group.system" },
  { icon: Users, labelKey: "sidebar.users", path: "/termine/dashboard/users", minRole: "admin", groupKey: "sidebar.group.system" },
  { icon: Settings, labelKey: "sidebar.settings", path: "/termine/dashboard/settings", minRole: "admin", groupKey: "sidebar.group.system" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-8 p-8 max-w-md w-full">
          <div className="flex flex-col items-center gap-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <CircleDot className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-center">
              Züri Garage Admin
            </h1>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              {t("sidebar.loginDesc")}
            </p>
          </div>
          <Button
            onClick={() => {
              window.location.href = "/termine/login";
            }}
            size="lg"
            className="w-full shadow-lg hover:shadow-xl transition-all"
          >
            {t("sidebar.login")}
          </Button>
        </div>
      </div>
    );
  }

  if (!hasMinRole(user.role as UserRole, "mitarbeiter")) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-4 p-8 max-w-md w-full text-center">
          <div className="p-3 rounded-xl bg-destructive/10">
            <CircleDot className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-xl font-bold">{t("sidebar.noAccess")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("sidebar.noAccessDesc")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const userRole = (user?.role || "user") as UserRole;
  const { data: myPerms } = trpc.permissions.mine.useQuery(undefined, {
    refetchInterval: 15_000, // Poll every 15s so admin permission changes propagate quickly
  });
  // Manager has a restricted view: only Dashboard, Kunden, Einlagerung
  const MANAGER_ALLOWED_PATHS = [
    "/termine/dashboard",
    "/termine/dashboard/customers",
    "/termine/dashboard/storage",
    "/termine/dashboard/scans",
  ];

  const visibleMenuItems = menuItems.filter((item) => {
    // First check role hierarchy
    if (!hasMinRole(userRole, item.minRole)) return false;
    // Manager: only allow specific pages
    if (userRole === "manager") {
      return MANAGER_ALLOWED_PATHS.includes(item.path);
    }
    // Admin and geschaeftsfuehrer always see everything
    if (userRole === "admin" || userRole === "geschaeftsfuehrer") return true;
    // If item has a permission requirement, check it against loaded permissions
    if (item.permission) {
      // If permissions haven't loaded yet, hide permission-gated items to avoid flash
      if (!myPerms) return false;
      return myPerms[item.permission] === true;
    }
    // No specific permission required, show based on role
    return true;
  });
  const activeMenuItem = visibleMenuItems.find((item) => item.path === location);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" className="border-r-0" disableTransition={isResizing}>
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-sidebar-accent rounded-lg transition-colors focus:outline-none shrink-0"
                aria-label="Navigation umschalten"
              >
                <PanelLeft className="h-4 w-4 text-sidebar-foreground/70" />
              </button>
              {!isCollapsed && (
                <div className="flex items-center gap-2 min-w-0">
                  <CircleDot className="h-4.5 w-4.5 text-sidebar-foreground/80 shrink-0" />
                  <span className="font-semibold tracking-tight truncate text-sidebar-foreground">
                    Züri Garage
                  </span>
                </div>
              )}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {visibleMenuItems.map((item, idx) => {
                const isActive = location === item.path;
                const prevGroupKey = idx > 0 ? visibleMenuItems[idx - 1].groupKey : null;
                const showGroupHeader = item.groupKey && item.groupKey !== prevGroupKey && item.groupKey !== "sidebar.group.overview";
                return (
                  <div key={item.path}>
                    {showGroupHeader && item.groupKey && (
                      <div className="px-3 pt-4 pb-1 group-data-[collapsible=icon]:hidden">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
                          {t(item.groupKey)}
                        </span>
                      </div>
                    )}
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        isActive={isActive}
                        onClick={() => setLocation(item.path)}
                        tooltip={t(item.labelKey)}
                        className="h-10 transition-all font-normal"
                      >
                        <item.icon className={`h-4 w-4 ${isActive ? "text-sidebar-primary" : ""}`} />
                        <span>{t(item.labelKey)}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </div>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-sidebar-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none">
                  <Avatar className="h-9 w-9 border border-sidebar-border shrink-0">
                    <AvatarFallback className="text-xs font-medium bg-sidebar-accent text-sidebar-accent-foreground">
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none text-sidebar-foreground">
                      {user?.name || "–"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${ROLE_COLORS[userRole]}`}>
                        {t(ROLE_KEYS[userRole])}
                      </span>
                    </div>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>{t("sidebar.logout")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <span className="tracking-tight text-foreground">
                {activeMenuItem ? t(activeMenuItem.labelKey) : "Admin"}
              </span>
            </div>
          </div>
        )}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </SidebarInset>
    </>
  );
}
