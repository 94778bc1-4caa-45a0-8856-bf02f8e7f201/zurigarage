import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Search, ShoppingCart, Package, Zap, Clock, TrendingDown,
  Plus, Minus, Trash2, Send, ArrowUpDown, Star, Tag, Truck,
  BarChart3, History, Filter, ChevronDown, ChevronUp, X, AlertCircle,
  Car, FileText, Fuel, Gauge, Cog, ChevronRight, Timer, Store,
  CircleDot, Image as ImageIcon, DollarSign, Percent, Hash, Fingerprint, Info
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

type SearchType = "artikelnr" | "oe_nummer" | "bezeichnung";
type SortMode = "standard" | "preis" | "marge";

const SEARCH_TYPE_KEYS: Record<SearchType, string> = {
  artikelnr: "ps.artikelnr",
  oe_nummer: "ps.oeNummer",
  bezeichnung: "ps.bezeichnung",
};

const VERFUEGBARKEIT_COLORS: Record<string, string> = {
  sofort: "bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30",
  lager: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  "1-2_tage": "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  "3-5_tage": "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30",
  auf_anfrage: "bg-gray-500/15 text-gray-700 dark:text-gray-300 border-gray-500/30",
  nicht_verfuegbar: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
};

const VERFUEGBARKEIT_KEYS: Record<string, string> = {
  sofort: "ps.availSofort",
  lager: "ps.availLager",
  "1-2_tage": "ps.avail12",
  "3-5_tage": "ps.avail35",
  auf_anfrage: "ps.availAnfrage",
  nicht_verfuegbar: "ps.availNicht",
};

const VERFUEGBARKEIT_DOT: Record<string, string> = {
  sofort: "bg-green-500",
  lager: "bg-emerald-500",
  "1-2_tage": "bg-blue-500",
  "3-5_tage": "bg-yellow-500",
  auf_anfrage: "bg-gray-400",
  nicht_verfuegbar: "bg-red-500",
};

const AVAIL_RANK: Record<string, number> = { sofort: 0, lager: 1, "1-2_tage": 2, "3-5_tage": 3, auf_anfrage: 4, nicht_verfuegbar: 5 };

function getDeliveryText(article: { verfuegbarkeit: string; lieferzeitStunden: number; lagerbestand: number; info?: string }, t: (k: any) => string): string {
  if (article.info) return article.info;
  if (article.lieferzeitStunden > 0) {
    if (article.lieferzeitStunden <= 2) return t("ps.expressDelivery" as any);
    if (article.lieferzeitStunden <= 4) return t("ps.nextTour" as any);
    if (article.lieferzeitStunden <= 24) return t("ps.nextWorkday" as any);
    return `ca. ${Math.round(article.lieferzeitStunden / 24)} ${t("ps.workdays" as any)}`;
  }
  const key = VERFUEGBARKEIT_KEYS[article.verfuegbarkeit];
  return key ? t(key as any) : article.verfuegbarkeit;
}

function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function PartsSearch() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("typenschein");
  const [searchQuery, setSearchQuery] = useState("");
  const [triggeredQuery, setTriggeredQuery] = useState("");
  const [addToCartDialog, setAddToCartDialog] = useState<{
    artikelNr: string; bezeichnung: string; hersteller: string;
    source: string; preis: number; listenpreis: number;
    rabatt: number; verfuegbarkeit: string;
    lieferzeitStunden: number; lagerbestand: number; oeNummer: string;
  } | null>(null);
  const [orderDialog, setOrderDialog] = useState(false);

  // Live compare search across all suppliers
  const liveCompareResults = trpc.parts.liveCompare.useQuery(
    { keyword: triggeredQuery },
    { enabled: triggeredQuery.length > 0, staleTime: 5 * 60 * 1000 }
  );

  const cart = trpc.parts.getCart.useQuery();
  const recentSearches = trpc.parts.recentSearches.useQuery();

  // Mutations
  const addToCartMut = trpc.parts.addToCart.useMutation({
    onSuccess: () => {
      toast.success(t("ps.addedToCart" as any));
      cart.refetch();
      setAddToCartDialog(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const updateCartMut = trpc.parts.updateCartItem.useMutation({
    onSuccess: () => cart.refetch(),
    onError: (err) => toast.error(err.message),
  });

  const removeFromCartMut = trpc.parts.removeFromCart.useMutation({
    onSuccess: () => {
      toast.success(t("ps.removedFromCart" as any));
      cart.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const clearCartMut = trpc.parts.clearCart.useMutation({
    onSuccess: () => {
      toast.success(t("ps.cartCleared" as any));
      cart.refetch();
    },
  });

  const placeOrdersMut = trpc.parts.placeOrders.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      cart.refetch();
      setOrderDialog(false);
      setActiveTab("search");
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSearch = () => {
    if (searchQuery.trim().length === 0) return;
    setTriggeredQuery(searchQuery.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  // Filters & sorting for Auteon-style comparison
  const [sortMode, setSortMode] = useState<SortMode>("standard");
  const [filterSupplier, setFilterSupplier] = useState<Set<string>>(new Set());
  const [filterHersteller, setFilterHersteller] = useState<Set<string>>(new Set());
  const [filterAvailability, setFilterAvailability] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(true);
  const [searchStartTime] = useState(() => Date.now());
  const [filterKategorie, setFilterKategorie] = useState<Set<string>>(new Set());
  const [requestedQty, setRequestedQty] = useState(1);

  // Group live compare results by article number + manufacturer for Auteon-style cards
  const groupedArticles = useMemo(() => {
    if (!liveCompareResults.data?.articles) return [];
    const groups = new Map<string, typeof liveCompareResults.data.articles>();
    for (const article of liveCompareResults.data.articles) {
      // Group by artikelNr + hersteller (like Auteon: each manufacturer article is a card)
      const key = `${article.artikelNr}__${article.hersteller}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(article);
    }
    return Array.from(groups.entries())
      .map(([key, articles]) => {
        // Sort offers by price within each card
        const sorted = [...articles].sort((a, b) => {
          if (a.preis === 0 && b.preis > 0) return 1;
          if (b.preis === 0 && a.preis > 0) return -1;
          return a.preis - b.preis;
        });
        const cheapestPrice = sorted.find(a => a.preis > 0)?.preis || 0;
        const cheapestSource = sorted.find(a => a.preis > 0)?.source || null;
        const fastestSource = [...articles]
          .filter(a => a.verfuegbarkeit !== "nicht_verfuegbar")
          .sort((a, b) => {
            const aTime = a.lieferzeitStunden || 999;
            const bTime = b.lieferzeitStunden || 999;
            if (aTime !== bTime) return aTime - bTime;
            return (AVAIL_RANK[a.verfuegbarkeit] ?? 5) - (AVAIL_RANK[b.verfuegbarkeit] ?? 5);
          })[0]?.source || null;
        const uvp = Math.max(...articles.map(a => a.listenpreis), 0);
        const kategorie = articles[0].bezeichnung?.split(",")[0]?.trim() || "";
        return {
          key,
          artikelNr: articles[0].artikelNr,
          oeNummer: articles[0].oeNummer,
          bezeichnung: articles[0].bezeichnung,
          hersteller: articles[0].hersteller,
          kategorie,
          imageUrl: articles.find(a => a.imageUrl)?.imageUrl,
          uvp,
          articles: sorted,
          suppliers: new Set(articles.map(a => a.source)),
          supplierCount: new Set(articles.map(a => a.source)).size,
          cheapestPrice,
          cheapestSource,
          fastestSource,
        };
      })
      .sort((a, b) => {
        if (sortMode === "preis") return (a.cheapestPrice || 99999) - (b.cheapestPrice || 99999);
        if (sortMode === "marge") return (b.uvp - b.cheapestPrice) - (a.uvp - a.cheapestPrice);
        // Standard: most suppliers first, then cheapest
        return b.supplierCount - a.supplierCount || (a.cheapestPrice || 99999) - (b.cheapestPrice || 99999);
      });
  }, [liveCompareResults.data, sortMode]);

  // Derive filter options from results
  const filterOptions = useMemo(() => {
    if (!liveCompareResults.data?.articles) return { suppliers: [], hersteller: [], categories: [], availabilities: [] };
    const suppliers = new Map<string, number>();
    const hersteller = new Map<string, number>();
    const categories = new Map<string, number>();
    const availabilities = new Map<string, number>();
    for (const a of liveCompareResults.data.articles) {
      suppliers.set(a.source, (suppliers.get(a.source) || 0) + 1);
      if (a.hersteller) hersteller.set(a.hersteller, (hersteller.get(a.hersteller) || 0) + 1);
      const cat = a.bezeichnung?.split(",")[0]?.trim();
      if (cat) categories.set(cat, (categories.get(cat) || 0) + 1);
      availabilities.set(a.verfuegbarkeit, (availabilities.get(a.verfuegbarkeit) || 0) + 1);
    }
    return {
      suppliers: Array.from(suppliers.entries()).sort((a, b) => b[1] - a[1]),
      hersteller: Array.from(hersteller.entries()).sort((a, b) => b[1] - a[1]),
      categories: Array.from(categories.entries()).sort((a, b) => b[1] - a[1]),
      availabilities: Array.from(availabilities.entries()).sort((a, b) => AVAIL_RANK[a[0]] - AVAIL_RANK[b[0]]),
    };
  }, [liveCompareResults.data]);

  // Apply filters
  const filteredArticles = useMemo(() => {
    return groupedArticles.filter(group => {
      if (filterSupplier.size > 0 && !group.articles.some(a => filterSupplier.has(a.source))) return false;
      if (filterHersteller.size > 0 && !filterHersteller.has(group.hersteller)) return false;
      if (filterAvailability.size > 0 && !group.articles.some(a => filterAvailability.has(a.verfuegbarkeit))) return false;
      if (filterKategorie.size > 0 && !filterKategorie.has(group.kategorie)) return false;
      return true;
    });
  }, [groupedArticles, filterSupplier, filterHersteller, filterAvailability, filterKategorie]);

  const toggleFilter = (set: Set<string>, value: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value); else next.add(value);
    setter(next);
  };

  const cartItemCount = cart.data?.totalItems || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Teile-Vergleich</h1>
          <p className="text-muted-foreground">Preise vergleichen bei allen Lieferanten</p>
        </div>
        <Button
          variant={activeTab === "cart" ? "default" : "outline"}
          onClick={() => setActiveTab("cart")}
          className="relative"
        >
          <ShoppingCart className="h-4 w-4 mr-2" />
          {t("ps.cart" as any)}
          {cartItemCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
              {cartItemCount}
            </Badge>
          )}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="typenschein">
            <Car className="h-4 w-4 mr-2" />
            {t("ps.typenschein" as any)}
          </TabsTrigger>
          <TabsTrigger value="search">
            <Search className="h-4 w-4 mr-2" />
            {t("ps.searchCompare" as any)}
          </TabsTrigger>
          <TabsTrigger value="cart" className="relative">
            <ShoppingCart className="h-4 w-4 mr-2" />
            {t("ps.cart" as any)} ({cartItemCount})
          </TabsTrigger>
          <TabsTrigger value="oe">
            <Hash className="h-4 w-4 mr-2" />
            {t("ps.oeSearch" as any)}
          </TabsTrigger>
          <TabsTrigger value="vin">
            <Fingerprint className="h-4 w-4 mr-2" />
            {t("ps.vinSearch" as any)}
          </TabsTrigger>
          <TabsTrigger value="catalog">
            <Package className="h-4 w-4 mr-2" />
            {t("ps.catalog" as any)}
          </TabsTrigger>
        </TabsList>

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* TYPENSCHEIN TAB */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <TabsContent value="typenschein" className="space-y-6">
          <TypenscheinSearch
            onSearchOE={(oe) => {
              setSearchQuery(oe);
              setTriggeredQuery(oe);
              setActiveTab("search");
            }}
          />
        </TabsContent>
        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* SEARCH TAB - Auteon-Style Comparison */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <TabsContent value="search" className="space-y-4">
          {/* Search Bar */}
          <Card className="border-primary/20">
            <CardContent className="pt-5 pb-4">
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    placeholder={t("ps.searchPlaceholder" as any)}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="pl-11 h-12 text-base"
                  />
                </div>
                <Button onClick={handleSearch} disabled={searchQuery.trim().length === 0} size="lg" className="h-12 px-8">
                  <Search className="h-5 w-5 mr-2" />
                  SUCHEN
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Loading State with animated supplier status */}
          {liveCompareResults.isLoading && (
            <Card>
              <CardContent className="py-10">
                <div className="flex items-center justify-center gap-6">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
                  <div>
                    <p className="font-medium text-lg">Suche bei allen Lieferanten...</p>
                    <p className="text-sm text-muted-foreground mt-1">Die Suche kann bis zu 60 Sekunden dauern</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* No results */}
          {liveCompareResults.data && liveCompareResults.data.articles.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-lg font-medium">Keine Ergebnisse</p>
                <p className="text-muted-foreground">
                  {t("ps.noResultsFor" as any)} "{triggeredQuery}".
                </p>
              </CardContent>
            </Card>
          )}

          {/* Results: Stats Bar + Filter Sidebar + Article Cards */}
          {liveCompareResults.data && liveCompareResults.data.articles.length > 0 && (
            <>
              {/* Stats Bar (like Auteon) */}
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{triggeredQuery}</h2>
                <div className="flex items-center gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-primary" />
                    <span className="font-bold text-lg">
                      {liveCompareResults.data.supplierResults.filter(s => s.count > 0).length}
                      <span className="text-muted-foreground font-normal text-sm"> / {liveCompareResults.data.supplierResults.length}</span>
                    </span>
                    <span className="text-muted-foreground">Händler</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" />
                    <span className="font-bold text-lg">{liveCompareResults.data.articles.length}</span>
                    <span className="text-muted-foreground">Angebote</span>
                  </div>
                </div>
              </div>

              {/* Supplier Status Badges */}
              <div className="flex flex-wrap gap-2">
                {liveCompareResults.data.supplierResults.map((sr) => (
                  <Badge
                    key={sr.supplier}
                    variant={sr.error ? "destructive" : sr.count > 0 ? "default" : "secondary"}
                    className="text-xs cursor-pointer"
                    onClick={() => {
                      if (sr.count > 0) toggleFilter(filterSupplier, sr.supplier, setFilterSupplier);
                    }}
                  >
                    <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${
                      sr.error ? "bg-red-400" : sr.count > 0 ? "bg-green-400" : "bg-gray-400"
                    }`} />
                    {sr.supplier}: {sr.error || `${sr.count} ${t("ps.articles" as any)}`}
                  </Badge>
                ))}
              </div>

              {/* Main Content: Sidebar + Cards */}
              <div className="flex gap-4">
                {/* Filter Sidebar */}
                {showFilters && (
                  <div className="w-64 shrink-0 space-y-4">
                    <Card>
                      <CardContent className="py-4 space-y-5">
                        {/* Angefragte Menge */}
                        <div>
                          <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5" /> Angefragte Menge
                          </h4>
                          <p className="text-xs text-muted-foreground mb-2">Klicke nach Ändern der Menge auf "Aktualisieren".</p>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center border rounded-md">
                              <button
                                className="px-2 py-1 hover:bg-muted text-sm"
                                onClick={() => setRequestedQty(Math.max(1, requestedQty - 1))}
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={requestedQty}
                                onChange={(e) => setRequestedQty(Math.max(1, parseInt(e.target.value) || 1))}
                                className="w-10 text-center text-sm py-1 border-x bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                className="px-2 py-1 hover:bg-muted text-sm"
                                onClick={() => setRequestedQty(requestedQty + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs h-8"
                              onClick={() => {
                                // Re-trigger search with same query to refresh
                                setTriggeredQuery("");
                                setTimeout(() => setTriggeredQuery(searchQuery.trim()), 50);
                              }}
                            >
                              AKTUALISIEREN
                            </Button>
                          </div>
                        </div>

                        {/* Sorting */}
                        <div>
                          <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                            <ArrowUpDown className="h-3.5 w-3.5" /> Sortierung
                          </h4>
                          <div className="flex flex-col gap-1">
                            {(["standard", "preis", "marge"] as SortMode[]).map((mode) => (
                              <button
                                key={mode}
                                onClick={() => setSortMode(mode)}
                                className={`text-left px-3 py-1.5 rounded-md text-sm transition-colors ${
                                  sortMode === mode
                                    ? "bg-primary text-primary-foreground font-medium"
                                    : "hover:bg-muted"
                                }`}
                              >
                                {mode === "standard" ? t("ps.sortStandard" as any) : mode === "preis" ? t("ps.sortPrice" as any) : t("ps.sortMargin" as any)}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Availability Filter - Auteon colored circles */}
                        {filterOptions.availabilities.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                              <CircleDot className="h-3.5 w-3.5" /> Verfügbarkeit
                            </h4>
                            <div className="flex gap-2">
                              {filterOptions.availabilities.map(([avail, count]) => {
                                const dotColor = VERFUEGBARKEIT_DOT[avail] || "bg-gray-400";
                                const isActive = filterAvailability.has(avail);
                                return (
                                  <button
                                    key={avail}
                                    onClick={() => toggleFilter(filterAvailability, avail, setFilterAvailability)}
                                    className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${
                                      isActive ? "bg-primary/10 ring-2 ring-primary" : "hover:bg-muted"
                                    }`}
                                    title={t(VERFUEGBARKEIT_KEYS[avail] as any) || avail}
                                  >
                                    <span className={`w-5 h-5 rounded-full ${dotColor} flex items-center justify-center`}>
                                      <span className="text-[9px] font-bold text-white">{count}</span>
                                    </span>
                                    <span className="text-[10px] text-muted-foreground leading-tight text-center">
                                      {avail === "sofort" ? t("ps.short.sofort" as any) : avail === "lager" ? t("ps.short.lager" as any) : avail === "1-2_tage" ? "1-2T" : avail === "3-5_tage" ? "3-5T" : avail === "auf_anfrage" ? t("ps.short.anfrage" as any) : "N/V"}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Kategorie Filter */}
                        {filterOptions.categories.length > 1 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                              <Cog className="h-3.5 w-3.5" /> Kategorie
                            </h4>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {filterOptions.categories.map(([name, count]) => (
                                <label key={name} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted px-2 py-1 rounded">
                                  <input
                                    type="checkbox"
                                    checked={filterKategorie.has(name)}
                                    onChange={() => toggleFilter(filterKategorie, name, setFilterKategorie)}
                                    className="rounded border-border"
                                  />
                                  <span className="flex-1 truncate text-xs">{name}</span>
                                  <span className="text-xs text-muted-foreground">{count}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Hersteller Filter */}
                        {filterOptions.hersteller.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                              <Tag className="h-3.5 w-3.5" /> Marke
                            </h4>
                            <div className="space-y-1 max-h-40 overflow-y-auto">
                              {filterOptions.hersteller.slice(0, 10).map(([name, count]) => (
                                <label key={name} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted px-2 py-1 rounded">
                                  <input
                                    type="checkbox"
                                    checked={filterHersteller.has(name)}
                                    onChange={() => toggleFilter(filterHersteller, name, setFilterHersteller)}
                                    className="rounded border-border"
                                  />
                                  <span className="flex-1 truncate">{name}</span>
                                  <span className="text-xs text-muted-foreground">{count}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Supplier Filter */}
                        {filterOptions.suppliers.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                              <Store className="h-3.5 w-3.5" /> Händler
                            </h4>
                            <div className="space-y-1">
                              {filterOptions.suppliers.map(([name, count]) => (
                                <label key={name} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted px-2 py-1 rounded">
                                  <input
                                    type="checkbox"
                                    checked={filterSupplier.has(name)}
                                    onChange={() => toggleFilter(filterSupplier, name, setFilterSupplier)}
                                    className="rounded border-border"
                                  />
                                  <span className="flex-1">{name}</span>
                                  <span className="text-xs text-muted-foreground">{count}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Clear Filters */}
                        {(filterSupplier.size > 0 || filterHersteller.size > 0 || filterAvailability.size > 0 || filterKategorie.size > 0) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full text-xs"
                            onClick={() => {
                              setFilterSupplier(new Set());
                              setFilterHersteller(new Set());
                              setFilterAvailability(new Set());
                              setFilterKategorie(new Set());
                            }}
                          >
                            <X className="h-3 w-3 mr-1" /> Filter zurücksetzen
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Article Cards */}
                <div className="flex-1 space-y-4 min-w-0">
                  {/* Results count */}
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      {filteredArticles.length} {t("ps.articles" as any)}{filteredArticles.length !== groupedArticles.length ? ` (${t("ps.filteredOf" as any)} ${groupedArticles.length})` : ""}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowFilters(!showFilters)}
                    >
                      <Filter className="h-4 w-4 mr-1" />
                      {showFilters ? t("ps.hideFilters" as any) : t("ps.filters" as any)}
                    </Button>
                  </div>

                  {/* Column Headers (like Auteon) */}
                  <div className="grid grid-cols-[14rem_1fr] text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2 border-b bg-muted/30 rounded-t-lg">
                    <span>{t("ps.productInfo" as any)}</span>
                    <div className="grid grid-cols-[9rem_1fr_8rem_3rem]">
                      <span>{t("ps.dealer" as any)}</span>
                      <span>{t("ps.availability" as any)}</span>
                      <span className="text-right">Angebot</span>
                      <span></span>
                    </div>
                  </div>

                  {/* Article Cards - Auteon Style */}
                  {filteredArticles.map((group) => (
                    <Card key={group.key} className="overflow-hidden">
                      {/* Three-column layout: Product Info | Supplier Offers | Prices */}
                      <div className="flex">
                        {/* Column 1: Product Information */}
                        <div className="w-56 shrink-0 p-4 border-r bg-muted/20">
                          {/* Product image placeholder */}
                          {group.imageUrl ? (
                            <img
                              src={group.imageUrl}
                              alt={group.bezeichnung}
                              className="w-full h-24 object-contain mb-3 rounded bg-white"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                          ) : (
                            <div className="w-full h-24 flex items-center justify-center bg-muted/50 rounded mb-3">
                              <ImageIcon className="h-8 w-8 text-muted-foreground/30" />
                            </div>
                          )}
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{group.hersteller}</p>
                          <p className="font-mono font-bold text-primary text-sm mt-0.5">{group.artikelNr}</p>
                          {group.oeNummer && (
                            <p className="text-xs text-muted-foreground mt-1">OE: {group.oeNummer}</p>
                          )}
                          {group.uvp > 0 && (
                            <p className="text-sm mt-2">
                              <span className="text-muted-foreground">UVP: </span>
                              <span className="font-medium">CHF {group.uvp.toFixed(2)}</span>
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">{group.bezeichnung}</p>
                        </div>

                        {/* Column 2+3: Supplier Offers */}
                        <div className="flex-1">
                          {group.articles.map((article, idx) => {
                            const isCheapest = group.cheapestSource === article.source && group.supplierCount > 1 && article.preis > 0;
                            const isFastest = group.fastestSource === article.source && group.supplierCount > 1 && article.verfuegbarkeit !== "nicht_verfuegbar";
                            const marge = article.listenpreis > 0 && article.preis > 0
                              ? Math.round((1 - article.preis / article.listenpreis) * 100)
                              : 0;

                            return (
                              <div
                                key={`${article.source}-${idx}`}
                                className={`flex items-center px-4 py-3 border-b last:border-b-0 gap-4 ${
                                  isCheapest ? "bg-green-50/50 dark:bg-green-950/20" :
                                  isFastest ? "bg-blue-50/50 dark:bg-blue-950/20" : ""
                                }`}
                              >
                                {/* Supplier Name + Badges */}
                                <div className="w-36 shrink-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${VERFUEGBARKEIT_DOT[article.verfuegbarkeit] || "bg-gray-400"}`} />
                                    <span className="font-semibold text-sm">{article.source}</span>
                                  </div>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {isCheapest && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-green-600 text-white">
                                        <DollarSign className="h-2.5 w-2.5" /> Günstigster
                                      </span>
                                    )}
                                    {isFastest && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-600 text-white">
                                        <Zap className="h-2.5 w-2.5" /> Schnellster
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Availability + Delivery Text */}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-muted-foreground truncate">
                                    {getDeliveryText(article, t)}
                                  </p>
                                  {article.lagerbestand > 0 && (
                                    <p className="text-xs text-muted-foreground">{article.lagerbestand} {t("ps.inStock" as any)}</p>
                                  )}
                                </div>

                                {/* Price */}
                                <div className="text-right shrink-0 w-32">
                                  <p className="text-lg font-bold">
                                    {article.preis > 0 ? `${article.preis.toFixed(2)} CHF` : "-"}
                                  </p>
                                  <div className="text-xs text-muted-foreground space-y-0.5">
                                    {article.listenpreis > 0 && (
                                      <p>{t("ps.dealerUvp" as any)}: {article.listenpreis.toFixed(2)} CHF</p>
                                    )}
                                    {marge > 0 && (
                                      <p className="text-green-600 font-medium">Marge: {marge}%</p>
                                    )}
                                  </div>
                                </div>

                                {/* Quantity + Add to Cart */}
                                <div className="shrink-0 flex items-center gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-9"
                                    onClick={() => {
                                      setAddToCartDialog({
                                        artikelNr: article.artikelNr,
                                        bezeichnung: article.bezeichnung,
                                        hersteller: article.hersteller,
                                        source: article.source,
                                        preis: article.preis,
                                        listenpreis: article.listenpreis || 0,
                                        rabatt: article.rabatt || 0,
                                        verfuegbarkeit: article.verfuegbarkeit || "",
                                        lieferzeitStunden: article.lieferzeitStunden || 0,
                                        lagerbestand: article.lagerbestand || 0,
                                        oeNummer: article.oeNummer || "",
                                      });
                                    }}
                                  >
                                    <ShoppingCart className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* CART TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="cart" className="space-y-6">
          {cart.isLoading && (
            <Card>
              <CardContent className="py-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              </CardContent>
            </Card>
          )}

          {cart.data && cart.data.items.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-lg font-medium">{t("ps.cartEmpty" as any)}</p>
                <p className="text-muted-foreground mb-4">
                  {t("ps.searchAndAdd" as any)}
                </p>
                <Button onClick={() => setActiveTab("search")}>
                  <Search className="h-4 w-4 mr-2" />
                  {t("ps.toSearch" as any)}
                </Button>
              </CardContent>
            </Card>
          )}

          {cart.data && cart.data.items.length > 0 && (
            <>
              {/* Cart Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="py-4 text-center">
                    <p className="text-2xl font-bold">{cart.data.totalItems}</p>
                    <p className="text-sm text-muted-foreground">Positionen</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="py-4 text-center">
                    <p className="text-2xl font-bold">{cart.data.bySupplier.length}</p>
                    <p className="text-sm text-muted-foreground">Lieferanten</p>
                  </CardContent>
                </Card>
                <Card className="border-primary">
                  <CardContent className="py-4 text-center">
                    <p className="text-2xl font-bold text-primary">
                      {formatCHF(cart.data.totalAmount)}
                    </p>
                    <p className="text-sm text-muted-foreground">Gesamtbetrag</p>
                  </CardContent>
                </Card>
              </div>

              {/* Cart by Supplier */}
              {cart.data.bySupplier.map((group) => (
                <Card key={group.source}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Truck className="h-4 w-4" />
                        {group.source.charAt(0).toUpperCase() + group.source.slice(1)}
                      </CardTitle>
                      <Badge variant="outline">{formatCHF(group.total)}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Artikel</TableHead>
                          <TableHead>Art.-Nr.</TableHead>
                          <TableHead className="text-center">Menge</TableHead>
                          <TableHead className="text-right">Stückpreis</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.items.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div>
                                <span className="font-medium">{item.bezeichnung}</span>
                                <span className="block text-xs text-muted-foreground">{item.hersteller}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{item.artikelNr}</TableCell>
                            <TableCell>
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => {
                                    if (item.menge > 1) {
                                      updateCartMut.mutate({ cartId: item.id, menge: item.menge - 1 });
                                    }
                                  }}
                                  disabled={item.menge <= 1}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-8 text-center font-medium">{item.menge}</span>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => {
                                    updateCartMut.mutate({ cartId: item.id, menge: item.menge + 1 });
                                  }}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">{formatCHF(parseFloat(String(item.preis)))}</TableCell>
                            <TableCell className="text-right font-bold">
                              {formatCHF(parseFloat(String(item.preis)) * item.menge)}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => removeFromCartMut.mutate({ cartId: item.id })}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}

              {/* Cart Actions */}
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  onClick={() => clearCartMut.mutate()}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Warenkorb leeren
                </Button>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold">
                    Total: {formatCHF(cart.data.totalAmount)}
                  </span>
                  <Button
                    size="lg"
                    onClick={() => setOrderDialog(true)}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    Bestellungen aufgeben ({cart.data.bySupplier.length} Lieferant{cart.data.bySupplier.length !== 1 ? "en" : ""})
                  </Button>
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* OE-NUMMER SUCHE TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="oe" className="space-y-4">
          <OeNummerSearch
            onCompare={(oe) => {
              setSearchQuery(oe);
              setTriggeredQuery(oe);
              setActiveTab("search");
            }}
          />
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* VIN-SUCHE TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="vin" className="space-y-4">
          <VinSearch />
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* CATALOG TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="catalog">
          <CatalogManager />
        </TabsContent>
      </Tabs>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ADD TO CART DIALOG */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <AddToCartDialog
        data={addToCartDialog}
        onClose={() => setAddToCartDialog(null)}
        onAdd={(data) => addToCartMut.mutate(data)}
        isLoading={addToCartMut.isPending}
      />

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ORDER DIALOG */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <OrderDialog
        open={orderDialog}
        onClose={() => setOrderDialog(false)}
        cart={cart.data}
        onConfirm={(data) => placeOrdersMut.mutate(data)}
        isLoading={placeOrdersMut.isPending}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Add to Cart Dialog
// ═══════════════════════════════════════════════════════════════════════════════

function AddToCartDialog({ data, onClose, onAdd, isLoading }: {
  data: {
    artikelNr: string; bezeichnung: string; hersteller: string;
    source: string; preis: number; listenpreis: number;
    rabatt: number; verfuegbarkeit: string;
    lieferzeitStunden: number; lagerbestand: number; oeNummer: string;
  } | null;
  onClose: () => void;
  onAdd: (data: {
    artikelNr: string; bezeichnung: string; hersteller: string;
    source: string; preis: string; listenpreis: string;
    rabatt: string; menge: number; verfuegbarkeit: string;
    lieferzeitStunden: number; lagerbestand: number; oeNummer: string;
  }) => void;
  isLoading: boolean;
}) {
  const [menge, setMenge] = useState(1);

  const { t } = useI18n();
  useEffect(() => {
    if (data) {
      setMenge(1);
    }
  }, [data]);
  if (!data) return null;

  return (
    <Dialog open={!!data} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>In Warenkorb</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="font-mono font-bold text-primary">{data.artikelNr}</p>
            <p className="font-medium">{data.bezeichnung}</p>
            <p className="text-xs text-muted-foreground">{data.hersteller}</p>
            <p className="text-sm text-muted-foreground mt-1">
              bei {data.source.charAt(0).toUpperCase() + data.source.slice(1)} · {formatCHF(data.preis)}
            </p>
          </div>

          <div>
            <Label>Menge</Label>
            <div className="flex items-center gap-2 mt-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setMenge(Math.max(1, menge - 1))}
              >
                <Minus className="h-3 w-3" />
              </Button>
              <Input
                type="number"
                value={menge}
                onChange={(e) => setMenge(Math.max(1, parseInt(e.target.value) || 1))}
                className="text-center h-8 w-20"
                min={1}
              />
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setMenge(menge + 1)}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t">
            <span className="text-lg font-bold">
              Total: {formatCHF(data.preis * menge)}
            </span>
            <Button
              onClick={() => onAdd({
                artikelNr: data.artikelNr,
                bezeichnung: data.bezeichnung,
                hersteller: data.hersteller,
                source: data.source,
                preis: data.preis.toFixed(2),
                listenpreis: (data.listenpreis || 0).toFixed(2),
                rabatt: (data.rabatt || 0).toFixed(2),
                menge,
                verfuegbarkeit: data.verfuegbarkeit || "",
                lieferzeitStunden: data.lieferzeitStunden || 0,
                lagerbestand: data.lagerbestand || 0,
                oeNummer: data.oeNummer || "",
              })}
              disabled={isLoading}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              {t("ps.add" as any)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Order Confirmation Dialog
// ═══════════════════════════════════════════════════════════════════════════════

function OrderDialog({ open, onClose, cart, onConfirm, isLoading }: {
  open: boolean;
  onClose: () => void;
  cart: any;
  onConfirm: (data: { notizen?: string; sources?: string[] }) => void;
  isLoading: boolean;
}) {
  const [notizen, setNotizen] = useState("");

  if (!cart) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Sammelbestellungen aufgeben</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="font-medium mb-2">Zusammenfassung:</p>
            {cart.bySupplier?.map((group: any) => (
              <div key={group.source} className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2">
                  <Truck className="h-3 w-3" />
                  {group.source.charAt(0).toUpperCase() + group.source.slice(1)}
                  <Badge variant="secondary" className="text-xs">
                    {group.items.length} Pos.
                  </Badge>
                </span>
                <span className="font-medium">{formatCHF(group.total)}</span>
              </div>
            ))}
            <div className="border-t mt-2 pt-2 flex items-center justify-between font-bold">
              <span>Gesamtbetrag</span>
              <span className="text-primary">{formatCHF(cart.totalAmount)}</span>
            </div>
          </div>

          <div>
            <Label>Notiz (optional)</Label>
            <Textarea
              value={notizen}
              onChange={(e) => setNotizen(e.target.value)}
              placeholder="Zusätzliche Informationen..."
              className="mt-1"
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>Abbrechen</Button>
            <Button
              onClick={() => onConfirm({ notizen: notizen || undefined })}
              disabled={isLoading}
            >
              <Send className="h-4 w-4 mr-2" />
              {cart.bySupplier?.length || 0} Bestellung{(cart.bySupplier?.length || 0) !== 1 ? "en" : ""} aufgeben
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Catalog Manager (simplified)
// ═══════════════════════════════════════════════════════════════════════════════

function CatalogManager() {
  const { t } = useI18n();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const parts = trpc.parts.listParts.useQuery({ limit: 50 });
  const categories = trpc.parts.categories.useQuery();

  const addPartMut = trpc.parts.addPart.useMutation({
    onSuccess: () => {
      toast.success(t("ps.partAdded" as any));
      parts.refetch();
      setShowAddDialog(false);
    },
    onError: (err) => toast.error(err.message),
  });
  const deletePartMut = trpc.parts.deletePart.useMutation({
    onSuccess: () => {
      toast.success(t("ps.partDeleted" as any));
      parts.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {parts.data?.total || 0} Artikel im Katalog
          </p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Artikel hinzufügen
        </Button>
      </div>

      {/* Categories */}
      {categories.data && categories.data.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categories.data.map((cat) => (
            <Badge key={cat.kategorie} variant="outline">
              {cat.kategorie} ({cat.count})
            </Badge>
          ))}
        </div>
      )}

      {/* Parts List */}
      {parts.data && parts.data.parts.length > 0 && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Art.-Nr.</TableHead>
                <TableHead>Bezeichnung</TableHead>
                <TableHead>Hersteller</TableHead>
                <TableHead>OE-Nr.</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parts.data.parts.map((part) => (
                <TableRow key={part.id}>
                  <TableCell className="font-mono font-bold">{part.artikelNr}</TableCell>
                  <TableCell>{part.bezeichnung}</TableCell>
                  <TableCell>{part.hersteller || "-"}</TableCell>
                  <TableCell className="font-mono text-sm">{part.oeNummer || "-"}</TableCell>
                  <TableCell>{part.kategorie || "-"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {part.teilTyp === "original" ? "OE" : part.teilTyp === "ident" ? "Ident" : "Uni"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => {
                        if (confirm("Artikel wirklich löschen?")) {
                          deletePartMut.mutate({ id: part.id });
                        }
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {parts.data && parts.data.parts.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">Katalog ist leer</p>
            <p className="text-muted-foreground">
              Füge Artikel hinzu oder importiere sie über den Lieferanten-Hub.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Add Part Dialog */}
      <AddPartDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        onAdd={(data) => addPartMut.mutate(data)}
        isLoading={addPartMut.isPending}
      />
    </div>
  );
}

function AddPartDialog({ open, onClose, onAdd, isLoading }: {
  open: boolean;
  onClose: () => void;
  onAdd: (data: any) => void;
  isLoading: boolean;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    artikelNr: "",
    bezeichnung: "",
    oeNummer: "",
    hersteller: "",
    kategorie: "",
    teilTyp: "ident" as "original" | "ident" | "universal",
  });

  useEffect(() => {
    if (open) {
      setForm({ artikelNr: "", bezeichnung: "", oeNummer: "", hersteller: "", kategorie: "", teilTyp: "ident" });
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Artikel hinzufügen</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Artikelnummer *</Label>
            <Input value={form.artikelNr} onChange={(e) => setForm({ ...form, artikelNr: e.target.value })} />
          </div>
          <div>
            <Label>Bezeichnung *</Label>
            <Input value={form.bezeichnung} onChange={(e) => setForm({ ...form, bezeichnung: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>OE-Nummer</Label>
              <Input value={form.oeNummer} onChange={(e) => setForm({ ...form, oeNummer: e.target.value })} />
            </div>
            <div>
              <Label>Hersteller</Label>
              <Input value={form.hersteller} onChange={(e) => setForm({ ...form, hersteller: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Kategorie</Label>
              <Input value={form.kategorie} onChange={(e) => setForm({ ...form, kategorie: e.target.value })} />
            </div>
            <div>
              <Label>Typ</Label>
              <Select value={form.teilTyp} onValueChange={(v) => setForm({ ...form, teilTyp: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="original">Original (OE)</SelectItem>
                  <SelectItem value="ident">Ident</SelectItem>
                  <SelectItem value="universal">Universal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>Abbrechen</Button>
            <Button
              onClick={() => onAdd(form)}
              disabled={isLoading || !form.artikelNr || !form.bezeichnung}
            >
              {t("ps.add" as any)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Typenschein Search Component
// ═══════════════════════════════════════════════════════════════════════════════

const TREIBSTOFF_ICONS: Record<string, string> = {
  benzin: "⛽",
  diesel: "🛢️",
  hybrid: "🔋",
  elektro: "⚡",
  gas: "💨",
};

const TREIBSTOFF_LABELS: Record<string, string> = {
  benzin: "Benzin",
  diesel: "Diesel",
  hybrid: "Hybrid",
  elektro: "Elektro",
  gas: "Gas",  // These are technical terms that stay the same across languages
};

const KATEGORIE_ICONS: Record<string, React.ReactNode> = {
  Bremsen: <Cog className="h-5 w-5" />,
  Filter: <Filter className="h-5 w-5" />,
  "Zündung": <Zap className="h-5 w-5" />,
  Fahrwerk: <Car className="h-5 w-5" />,
  Beleuchtung: <Star className="h-5 w-5" />,
  "Kühlung": <Gauge className="h-5 w-5" />,
  Antrieb: <Cog className="h-5 w-5" />,
  Auspuff: <Truck className="h-5 w-5" />,
};

/** Vehicle from live supplier search */
type LiveVehicle = {
  vehicleId: string;
  ktype: number;
  marke: string;
  modell: string;
  ausfuehrung: string;
  displayName: string;
  baujahrVon: string;
  baujahrBis: string;
  karosserieform: string;
  treibstoff: string;
  motorcode: string;
  leistungKw: number;
  antrieb: string;
  source: string;
};

function TypenscheinSearch({
  onPartSelected,
  onSearchOE,
}: {
  onPartSelected?: (partId: number) => void;
  onSearchOE: (oe: string) => void;
}) {
  const { t } = useI18n();
  const [typenscheinNr, setTypenscheinNr] = useState("");
  const [triggeredNr, setTriggeredNr] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicle | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null);
  // Keyword search fallback state
  const [articleKeyword, setArticleKeyword] = useState("");
  const [triggeredKeyword, setTriggeredKeyword] = useState("");

  // Live Typenschein search across all supplier shops
  const searchResults = trpc.parts.searchTypenschein.useQuery(
    { typenscheinNr: triggeredNr },
    { enabled: triggeredNr.length > 0 }
  );

  // Live categories from the selected supplier
  const liveCategories = trpc.parts.liveCategories.useQuery(
    { supplierId: selectedSupplierId!, vehicleId: selectedVehicle?.vehicleId || "" },
    { enabled: !!selectedVehicle && !!selectedSupplierId }
  );

  // Live articles from the selected supplier + category
  const liveArticles = trpc.parts.liveArticles.useQuery(
    {
      supplierId: selectedSupplierId!,
      vehicleId: selectedVehicle?.vehicleId || "",
      categoryId: selectedCategory || "",
    },
    { enabled: !!selectedVehicle && !!selectedSupplierId && !!selectedCategory }
  );

  // Keyword article search (fallback when categories are empty)
  const keywordArticles = trpc.parts.liveArticleSearch.useQuery(
    {
      supplierId: selectedSupplierId!,
      keyword: triggeredKeyword,
      vehicleId: selectedVehicle?.vehicleId,
    },
    { enabled: !!selectedSupplierId && triggeredKeyword.length > 0 }
  );

  const handleSearch = () => {
    if (typenscheinNr.trim().length === 0) return;
    setTriggeredNr(typenscheinNr.trim());
    setSelectedVehicle(null);
    setSelectedCategory(null);
    setSelectedSupplierId(null);
    setArticleKeyword("");
    setTriggeredKeyword("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const handleSelectVehicle = (v: LiveVehicle) => {
    setSelectedVehicle(v);
    setSelectedCategory(null);
    setArticleKeyword("");
    setTriggeredKeyword("");
  };

  const handleKeywordSearch = () => {
    if (articleKeyword.trim().length === 0) return;
    setTriggeredKeyword(articleKeyword.trim());
  };

  const handleKeywordKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleKeywordSearch();
  };

  // Flatten category tree for display
  const flatCategories = useMemo(() => {
    if (!liveCategories.data) return [];
    const flat: Array<{ id: string; name: string; depth: number; count?: number }> = [];
    function walk(cats: typeof liveCategories.data, depth: number) {
      if (!cats) return;
      for (const cat of cats) {
        flat.push({ id: cat.categoryId, name: cat.name, depth, count: cat.articleCount });
        if (cat.children) walk(cat.children, depth + 1);
      }
    }
    walk(liveCategories.data, 0);
    return flat;
  }, [liveCategories.data]);

  // Always show keyword search as primary flow
  const categoriesAvailable = !!selectedSupplierId && !liveCategories.isLoading && flatCategories.length > 0;

  // Determine which articles to show (from categories or keyword search)
  const displayArticles = selectedCategory ? liveArticles.data : (triggeredKeyword ? keywordArticles.data : null);
  const articlesLoading = selectedCategory ? liveArticles.isLoading : keywordArticles.isLoading;

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {t("ps.searchByTypenschein" as any)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Car className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("ps.phTypenschein" as any)}
                value={typenscheinNr}
                onChange={(e) => setTypenscheinNr(e.target.value.toUpperCase())}
                onKeyDown={handleKeyDown}
                className="pl-10 font-mono text-lg tracking-wider"
              />
            </div>
            <Button onClick={handleSearch} disabled={typenscheinNr.trim().length === 0 || searchResults.isLoading} size="lg">
              <Search className="h-4 w-4 mr-2" />
              {t("ps.search" as any)}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {t("ps.typenscheinHint" as any)}
          </p>
        </CardContent>
      </Card>

      {/* Loading */}
      {searchResults.isLoading && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Fahrzeug wird bei allen Lieferanten gesucht...</p>
            <p className="text-xs text-muted-foreground mt-1">Dies kann einige Sekunden dauern</p>
          </CardContent>
        </Card>
      )}

      {/* Supplier Status */}
      {searchResults.data?.supplierResults && searchResults.data.supplierResults.length > 0 && !selectedVehicle && (
        <div className="flex flex-wrap gap-2">
          {searchResults.data.supplierResults.map((sr) => (
            <Badge
              key={sr.supplier}
              variant={sr.count > 0 ? "default" : sr.error ? "destructive" : "secondary"}
              className="text-xs"
            >
              {sr.supplier}: {sr.count > 0 ? `${sr.count} Treffer` : sr.error || "0 Treffer"}
            </Badge>
          ))}
        </div>
      )}

      {/* No results */}
      {searchResults.data && searchResults.data.vehicles.length === 0 && !selectedVehicle && (
        <Card>
          <CardContent className="py-12 text-center">
            <Car className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">{t("ps.noVehicleTitle" as any)}</p>
            <p className="text-muted-foreground">
              {t("ps.noVehicleFound" as any)} "{triggeredNr}".
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {t("ps.tryOtherNumber" as any)}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Vehicle Selection */}
      {searchResults.data && searchResults.data.vehicles.length > 0 && !selectedVehicle && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {searchResults.data.vehicles.length} {t("ps.vehiclesFound" as any)}
          </p>
          {searchResults.data.vehicles.map((v) => (
            <Card
              key={`${v.vehicleId}-${v.source}`}
              className="cursor-pointer hover:border-primary transition-colors"
              onClick={() => handleSelectVehicle(v as LiveVehicle)}
            >
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <Badge variant="outline" className="font-mono font-bold text-primary">
                        {triggeredNr}
                      </Badge>
                      <span className="text-lg font-bold">
                        {v.marke} {v.modell}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {v.source}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">{v.ausfuehrung || v.displayName}</p>
                    <div className="flex items-center gap-4 mt-2 text-sm">
                      {v.treibstoff && (
                        <span className="flex items-center gap-1">
                          {TREIBSTOFF_ICONS[v.treibstoff] || ""} {TREIBSTOFF_LABELS[v.treibstoff] || v.treibstoff}
                        </span>
                      )}
                      {v.leistungKw > 0 && (
                        <span className="flex items-center gap-1">
                          <Gauge className="h-3 w-3" /> {Math.round(v.leistungKw * 1.36)} PS ({v.leistungKw} kW)
                        </span>
                      )}
                      {v.motorcode && (
                        <span className="font-mono text-xs">{v.motorcode}</span>
                      )}
                      {v.baujahrVon && (
                        <span>
                          {v.baujahrVon}{v.baujahrBis ? `–${v.baujahrBis}` : "+"}
                        </span>
                      )}
                      {v.karosserieform && (
                        <span>{v.karosserieform}</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Selected Vehicle Detail + Live Categories + Articles */}
      {selectedVehicle && (
        <div className="space-y-4">
          <Button
            variant="ghost"
            onClick={() => {
              setSelectedVehicle(null);
              setSelectedCategory(null);
              setSelectedSupplierId(null);
            }}
            className="mb-2"
          >
            ← Zurück zur Auswahl
          </Button>

          {/* Vehicle Info Card */}
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <Car className="h-6 w-6 text-primary" />
                    <span className="text-xl font-bold">
                      {selectedVehicle.marke} {selectedVehicle.modell}
                    </span>
                    <Badge variant="outline" className="font-mono">
                      {triggeredNr}
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      {selectedVehicle.source}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground mb-3">{selectedVehicle.ausfuehrung || selectedVehicle.displayName}</p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-2 text-sm">
                    {selectedVehicle.motorcode && (
                      <div>
                        <span className="text-muted-foreground">Motorcode:</span>{" "}
                        <span className="font-mono font-medium">{selectedVehicle.motorcode}</span>
                      </div>
                    )}
                    {selectedVehicle.treibstoff && (
                      <div>
                        <span className="text-muted-foreground">Treibstoff:</span>{" "}
                        <span className="font-medium">
                          {TREIBSTOFF_ICONS[selectedVehicle.treibstoff]} {TREIBSTOFF_LABELS[selectedVehicle.treibstoff] || selectedVehicle.treibstoff}
                        </span>
                      </div>
                    )}
                    {selectedVehicle.leistungKw > 0 && (
                      <div>
                        <span className="text-muted-foreground">Leistung:</span>{" "}
                        <span className="font-medium">{Math.round(selectedVehicle.leistungKw * 1.36)} PS / {selectedVehicle.leistungKw} kW</span>
                      </div>
                    )}
                    {selectedVehicle.karosserieform && (
                      <div>
                        <span className="text-muted-foreground">Karosserie:</span>{" "}
                        <span className="font-medium">{selectedVehicle.karosserieform}</span>
                      </div>
                    )}
                    {selectedVehicle.antrieb && (
                      <div>
                        <span className="text-muted-foreground">Antrieb:</span>{" "}
                        <span className="font-medium">{selectedVehicle.antrieb}</span>
                      </div>
                    )}
                    {selectedVehicle.baujahrVon && (
                      <div>
                        <span className="text-muted-foreground">Baujahr:</span>{" "}
                        <span className="font-medium">
                          {selectedVehicle.baujahrVon}{selectedVehicle.baujahrBis ? `–${selectedVehicle.baujahrBis}` : "+"}
                        </span>
                      </div>
                    )}
                    {selectedVehicle.ktype > 0 && (
                      <div>
                        <span className="text-muted-foreground">KType:</span>{" "}
                        <span className="font-mono font-medium">{selectedVehicle.ktype}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Supplier selector for categories/articles (if vehicle found by multiple suppliers) */}
          {!selectedSupplierId && (
            <Card>
              <CardContent className="py-6 text-center">
                <p className="text-muted-foreground mb-3">Wähle einen Lieferanten-Katalog für die Teile-Suche:</p>
                <div className="flex flex-wrap justify-center gap-3">
                  {searchResults.data?.supplierResults
                    .filter(sr => sr.count > 0)
                    .map((sr) => (
                        <Button
                          key={sr.supplier}
                          variant="outline"
                          size="lg"
                          onClick={() => {
                            setSelectedSupplierId(sr.supplierId);
                            toast.info(`Lade Katalog von ${sr.supplier}...`);
                          }}
                          className="gap-2"
                        >
                          <Package className="h-4 w-4" />
                          {sr.supplier}
                        </Button>
                    ))}
                </div>
                <p className="text-xs text-muted-foreground mt-4">
                  {t("ps.tipOeSearch" as any)}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Primary: Keyword / OE-Number Search */}
          {selectedSupplierId && !selectedCategory && (
            <Card>
              <CardContent className="py-5">
                <div className="flex items-center gap-2 mb-3">
                  <Search className="h-5 w-5 text-primary" />
                  <h3 className="font-bold text-base">{t("ps.searchParts" as any)}</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  {t("ps.keywordSearchHint" as any)}
                </p>
                <div className="flex gap-3">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t("ps.phKeywordSearch" as any)}
                      value={articleKeyword}
                      onChange={(e) => setArticleKeyword(e.target.value)}
                      onKeyDown={handleKeywordKeyDown}
                      className="pl-10 font-mono"
                    />
                  </div>
                  <Button
                    onClick={handleKeywordSearch}
                    disabled={articleKeyword.trim().length === 0 || keywordArticles.isLoading}
                  >
                    <Search className="h-4 w-4 mr-2" />
                    {t("ps.search" as any)}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {["Bremsbelag", "Ölfilter", "Zündkerze", "Luftfilter", "Keilriemen", "Stossdämpfer"].map((term) => (
                    <Badge
                      key={term}
                      variant="outline"
                      className="cursor-pointer hover:bg-primary/10 transition-colors"
                      onClick={() => {
                        setArticleKeyword(term);
                        setTriggeredKeyword(term);
                      }}
                    >
                      {term}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Optional: Category Navigation (when available from supplier) */}
          {categoriesAvailable && !selectedCategory && !triggeredKeyword && (
            <div className="space-y-2">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                {t("ps.browseByCategory" as any)}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {flatCategories.filter(c => c.depth === 0).map((cat) => (
                  <Card
                    key={cat.id}
                    className="cursor-pointer hover:border-primary transition-colors"
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    <CardContent className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Cog className="h-4 w-4 text-primary" />
                        <span className="font-medium">{cat.name}</span>
                      </div>
                      {cat.count !== undefined && cat.count > 0 && (
                        <Badge variant="secondary" className="text-xs">{cat.count}</Badge>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Articles Loading */}
          {(selectedCategory ? liveArticles.isLoading : (triggeredKeyword && keywordArticles.isLoading)) && (
            <Card>
              <CardContent className="py-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
                <p className="text-muted-foreground">Artikel werden gesucht...</p>
              </CardContent>
            </Card>
          )}

          {/* Articles List (from either categories or keyword search) */}
          {displayArticles && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (selectedCategory) {
                      setSelectedCategory(null);
                    } else {
                      setTriggeredKeyword("");
                    }
                  }}
                >
                  ← {selectedCategory ? t("ps.backToCategories" as any) : t("ps.newSearch" as any)}
                </Button>
                <p className="text-sm text-muted-foreground">
                  {displayArticles.length} {t("ps.articlesFound" as any)}
                  {triggeredKeyword && !selectedCategory && (
                    <span className="ml-1">für "{triggeredKeyword}"</span>
                  )}
                </p>
              </div>

              {displayArticles.length === 0 && (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Package className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">
                      {selectedCategory ? t("ps.noArticlesInCategory" as any) : `${t("ps.noArticlesFor" as any)} "${triggeredKeyword}"`}
                    </p>
                    {!selectedCategory && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Versuche einen anderen Suchbegriff oder eine OE-Nummer.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {displayArticles.map((article, idx) => (
                <Card key={`${article.artikelNr}-${idx}`} className="hover:border-primary/50 transition-colors">
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                          <span className="font-mono font-bold text-primary text-sm">
                            {article.artikelNr}
                          </span>
                          {article.oeNummer && (
                            <Badge
                              variant="outline"
                              className="text-xs cursor-pointer hover:bg-primary/10"
                              onClick={() => onSearchOE(article.oeNummer)}
                            >
                              OE: {article.oeNummer}
                            </Badge>
                          )}
                          <Badge variant="secondary" className="text-xs">
                            {article.teilTyp === "original" ? "Original" :
                             article.teilTyp === "ident" ? "Ident" : t("ps.universal" as any)}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {article.source}
                          </Badge>
                        </div>
                        <p className="font-medium text-sm">{article.bezeichnung}</p>
                        {article.hersteller && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            <Tag className="h-3 w-3 inline mr-1" />{article.hersteller}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="font-bold text-lg">
                            CHF {article.preis.toFixed(2)}
                          </p>
                          {article.listenpreis > article.preis && (
                            <p className="text-xs text-muted-foreground line-through">
                              CHF {article.listenpreis.toFixed(2)}
                            </p>
                          )}
                          {article.rabatt > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              -{article.rabatt}%
                            </Badge>
                          )}
                        </div>
                        <div className="text-right text-xs">
                          <Badge
                            variant={article.verfuegbarkeit === "sofort" || article.verfuegbarkeit === "lager" ? "default" : "secondary"}
                          >
                            {t(VERFUEGBARKEIT_KEYS[article.verfuegbarkeit] as any) || article.verfuegbarkeit}
                          </Badge>
                          {article.lagerbestand > 0 && (
                            <p className="text-muted-foreground mt-1">{article.lagerbestand} St.</p>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onSearchOE(article.oeNummer || article.artikelNr)}
                        >
                          {t("ps.compare" as any)}
                          <ChevronRight className="h-3 w-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// OE-NUMMER SUCHE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function OeNummerSearch({ onCompare }: { onCompare: (oe: string) => void }) {
  const { t } = useI18n();
  const [oeQuery, setOeQuery] = useState("");
  const [triggeredOe, setTriggeredOe] = useState("");

  const oeResults = trpc.parts.liveCompare.useQuery(
    { keyword: triggeredOe },
    { enabled: triggeredOe.length > 0 }
  );

  const handleSearch = () => {
    if (oeQuery.trim().length === 0) return;
    setTriggeredOe(oeQuery.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hash className="h-5 w-5 text-primary" />
            {t("ps.oeSearchTitle" as any)}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("ps.oeSearchDesc" as any)}
          </p>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder={t("ps.oeSearchPlaceholder" as any)}
                value={oeQuery}
                onChange={(e) => setOeQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                className="pl-11 h-12 text-base font-mono"
              />
            </div>
            <Button onClick={handleSearch} disabled={oeQuery.trim().length === 0} size="lg" className="h-12 px-8">
              <Search className="h-5 w-5 mr-2" />
              {t("ps.search" as any)}
            </Button>
          </div>

          <div className="bg-muted/50 rounded-lg p-3 flex items-start gap-2">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              {t("ps.oeSearchHint" as any)}
            </p>
          </div>

          {/* Connected suppliers info */}
          <div className="flex flex-wrap gap-2">
            {["Derendinger", "Rhiag", "ESA", "Lorch", "Krautli"].map((name) => (
              <Badge key={name} variant="outline" className="text-xs">
                <Store className="h-3 w-3 mr-1" />
                {name}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Loading */}
      {oeResults.isLoading && (
        <Card>
          <CardContent className="py-10">
            <div className="flex items-center justify-center gap-6">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
              <div>
                <p className="font-medium text-lg">{t("ps.oeSearching" as any)}</p>
                <p className="text-sm text-muted-foreground mt-1">{t("ps.oeSearchWait" as any)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* No results */}
      {oeResults.data && oeResults.data.articles.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">{t("ps.noResults" as any)}</p>
            <p className="text-muted-foreground">
              {t("ps.noResultsFor" as any)} "{triggeredOe}".
            </p>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {oeResults.data && oeResults.data.articles.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">
              OE: {triggeredOe} — {oeResults.data.articles.length} {t("ps.articles" as any)}
            </h3>
            <Button variant="outline" onClick={() => onCompare(triggeredOe)}>
              <BarChart3 className="h-4 w-4 mr-2" />
              {t("ps.oeOpenCompare" as any)}
            </Button>
          </div>

          {/* Supplier status */}
          <div className="flex flex-wrap gap-2">
            {oeResults.data.supplierResults.map((sr: any) => (
              <Badge
                key={sr.supplier}
                variant={sr.count > 0 ? "default" : sr.error ? "destructive" : "secondary"}
                className="text-xs"
              >
                {sr.supplier}: {sr.count > 0 ? `${sr.count} Treffer` : sr.error || "0"}
              </Badge>
            ))}
          </div>

          {/* Article list */}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ps.artNr" as any)}</TableHead>
                    <TableHead>{t("ps.bezeichnung" as any)}</TableHead>
                    <TableHead>{t("ps.manufacturer" as any)}</TableHead>
                    <TableHead>{t("ps.dealer" as any)}</TableHead>
                    <TableHead className="text-right">{t("ps.offer" as any)}</TableHead>
                    <TableHead>{t("ps.availability" as any)}</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {oeResults.data.articles.slice(0, 50).map((a: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-sm">{a.artikelNr}</TableCell>
                      <TableCell>{a.bezeichnung}</TableCell>
                      <TableCell>{a.hersteller || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{a.source}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        CHF {(a.preis || 0).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={a.verfuegbarkeit === "sofort" || a.verfuegbarkeit === "lager" ? "default" : "secondary"} className="text-xs">
                          {a.verfuegbarkeit || "-"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => onCompare(a.artikelNr)}>
                          <BarChart3 className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// VIN-SUCHE COMPONENT (Placeholder)
// ═══════════════════════════════════════════════════════════════════════════════

function VinSearch() {
  const { t } = useI18n();
  const [vinQuery, setVinQuery] = useState("");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Fingerprint className="h-5 w-5 text-primary" />
            {t("ps.vinSearchTitle" as any)}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("ps.vinSearchDesc" as any)}
          </p>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Fingerprint className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder={t("ps.vinSearchPlaceholder" as any)}
                value={vinQuery}
                onChange={(e) => setVinQuery(e.target.value.toUpperCase())}
                className="pl-11 h-12 text-base font-mono tracking-wider"
                maxLength={17}
              />
            </div>
            <Button
              size="lg"
              className="h-12 px-8"
              disabled
              onClick={() => toast.info(t("ps.vinComingSoon" as any))}
            >
              <Search className="h-5 w-5 mr-2" />
              {t("ps.search" as any)}
            </Button>
          </div>

          {/* VIN format hint */}
          <div className="bg-muted/50 rounded-lg p-3 flex items-start gap-2">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              {t("ps.vinFormatHint" as any)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Placeholder: API access required */}
      <Card className="border-dashed border-2 border-muted-foreground/20">
        <CardContent className="py-12 text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <Fingerprint className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">{t("ps.vinNotAvailable" as any)}</h3>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto">
              {t("ps.vinNotAvailableDesc" as any)}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            <Badge variant="outline" className="px-3 py-1">
              <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3C/svg%3E" alt="" className="h-4 w-4 mr-1 opacity-50" />
              Partslink24
            </Badge>
            <Badge variant="outline" className="px-3 py-1">
              Audatex
            </Badge>
            <Badge variant="outline" className="px-3 py-1">
              TecDoc
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {t("ps.vinContactSupport" as any)}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
