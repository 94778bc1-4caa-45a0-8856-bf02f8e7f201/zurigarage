// ═══════════════════════════════════════════════════════════════════════════════
// Shared types for all supplier shop connectors
// ═══════════════════════════════════════════════════════════════════════════════

/** Vehicle info returned from a Typenschein search */
export interface VehicleResult {
  /** Supplier-specific vehicle ID (e.g. "V17104M18695" for D-Store) */
  vehicleId: string;
  /** KType ID (TecDoc standard, shared across suppliers) */
  ktype: number;
  /** Brand name */
  marke: string;
  /** Model name */
  modell: string;
  /** Variant / Ausführung */
  ausfuehrung: string;
  /** Full display string */
  displayName: string;
  /** Build year from (YYYYMM or YYYY) */
  baujahrVon: string;
  /** Build year to (YYYYMM or YYYY) */
  baujahrBis: string;
  /** Body type (Schrägheck, Limousine, etc.) */
  karosserieform: string;
  /** Fuel type */
  treibstoff: string;
  /** Engine code */
  motorcode: string;
  /** Power in kW */
  leistungKw: number;
  /** Drive type (Frontantrieb, etc.) */
  antrieb: string;
  /** Source supplier */
  source: string;
}

/** Parts category from a supplier catalog */
export interface PartsCategory {
  /** Supplier-specific category ID */
  categoryId: string;
  /** Category name */
  name: string;
  /** Parent category ID (null for top-level) */
  parentId: string | null;
  /** Number of articles in this category */
  articleCount?: number;
  /** Child categories */
  children?: PartsCategory[];
}

/** A single part/article from a supplier */
export interface SupplierArticle {
  /** Supplier-specific article number */
  artikelNr: string;
  /** OE number(s) */
  oeNummer: string;
  /** Article description */
  bezeichnung: string;
  /** Manufacturer/brand */
  hersteller: string;
  /** Price in CHF */
  preis: number;
  /** List price (before discount) */
  listenpreis: number;
  /** Discount percentage */
  rabatt: number;
  /** Availability status */
  verfuegbarkeit: "sofort" | "lager" | "1-2_tage" | "3-5_tage" | "auf_anfrage" | "nicht_verfuegbar";
  /** Delivery time in hours */
  lieferzeitStunden: number;
  /** Stock quantity */
  lagerbestand: number;
  /** Part type */
  teilTyp: "original" | "ident" | "universal";
  /** Source supplier name */
  source: string;
  /** Image URL if available */
  imageUrl?: string;
  /** Additional info/notes */
  info?: string;
}

/** Interface that every supplier connector must implement */
export interface SupplierConnector {
  /** Unique supplier identifier */
  readonly name: string;
  /** Whether this connector supports Typenschein search */
  readonly supportsTypenschein: boolean;
  /** Whether this connector supports OE number search */
  readonly supportsOeNummer: boolean;
  /** Whether this connector supports VIN search */
  readonly supportsVin: boolean;

  /** Login to the supplier shop. Returns true if successful. */
  login(credentials: Record<string, string>): Promise<boolean>;

  /** Search for a vehicle by Swiss Typenschein number */
  searchByTypenschein(typenscheinNr: string): Promise<VehicleResult[]>;

  /** Get parts categories for a vehicle */
  getCategories(vehicleId: string): Promise<PartsCategory[]>;

  /** Search for articles/parts by category for a vehicle */
  getArticles(vehicleId: string, categoryId: string): Promise<SupplierArticle[]>;

  /** Search for articles by OE number */
  searchByOeNummer?(oeNummer: string): Promise<SupplierArticle[]>;

  /** Search for articles by free-text keyword (fallback when categories unavailable) */
  searchArticlesByKeyword?(keyword: string, vehicleId?: string): Promise<SupplierArticle[]>;

  /** Cleanup/logout */
  dispose(): Promise<void>;
}

/** Session cache entry for a supplier connector */
export interface ConnectorSession {
  connector: SupplierConnector;
  loginTime: number;
  expiresAt: number;
}
