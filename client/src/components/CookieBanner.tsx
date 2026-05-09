import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Cookie } from "lucide-react";

const COOKIE_CONSENT_KEY = "zueri-garage-cookie-consent";

type ConsentState = {
  necessary: boolean;
  analytics: boolean;
  timestamp: number;
};

/** Load analytics script dynamically only after user consent */
function loadAnalyticsScript() {
  // Prevent double-loading
  if (document.getElementById("analytics-script")) return;

  const endpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT;
  const websiteId = import.meta.env.VITE_ANALYTICS_WEBSITE_ID;

  if (!endpoint || !websiteId) return;

  const script = document.createElement("script");
  script.id = "analytics-script";
  script.defer = true;
  script.src = `${endpoint}/umami`;
  script.dataset.websiteId = websiteId;
  document.body.appendChild(script);
}

/** Remove analytics script and cookies if consent is revoked */
function removeAnalyticsScript() {
  const script = document.getElementById("analytics-script");
  if (script) script.remove();
}

export function useCookieConsent() {
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ConsentState;
        setConsent(parsed);
        // If user previously accepted analytics, load the script
        if (parsed.analytics) {
          loadAnalyticsScript();
        }
      }
    } catch {
      // ignore
    }
    setLoaded(true);
  }, []);

  const saveConsent = useCallback((analytics: boolean) => {
    const state: ConsentState = {
      necessary: true,
      analytics,
      timestamp: Date.now(),
    };
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(state));
    setConsent(state);

    if (analytics) {
      loadAnalyticsScript();
    } else {
      removeAnalyticsScript();
    }
  }, []);

  return { consent, saveConsent, loaded };
}

export default function CookieBanner() {
  const { consent, saveConsent, loaded } = useCookieConsent();
  const [showDetails, setShowDetails] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show banner after a short delay if no consent given
    if (loaded && consent === null) {
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
  }, [consent, loaded]);

  // Add/remove padding to body when banner is visible to prevent overlap
  useEffect(() => {
    if (visible) {
      document.body.style.paddingBottom = "180px";
    } else {
      document.body.style.paddingBottom = "";
    }
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [visible]);

  if (!loaded || consent !== null || !visible) return null;

  return (
    <>
      {/* Subtle backdrop overlay */}
      <div className="fixed inset-0 z-40 bg-black/5 backdrop-blur-[1px] pointer-events-none" />

      <div className="fixed bottom-0 left-0 right-0 z-50 p-3 sm:p-4 animate-in slide-in-from-bottom-4 duration-500">
        <div className="max-w-2xl mx-auto bg-card border rounded-2xl shadow-2xl shadow-black/10 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 shrink-0">
              <Cookie className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="font-semibold text-sm">Cookie-Einstellungen</h3>
                <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                  Wir verwenden Cookies, um Ihnen die bestmögliche Erfahrung auf unserer Website zu bieten.
                  Technisch notwendige Cookies sind für den Betrieb erforderlich.
                  Analyse-Cookies helfen uns, die Website zu verbessern.
                </p>
                <p className="text-xs text-muted-foreground mt-1.5">
                  <strong>Wichtig:</strong> Tracking-Skripte werden erst nach Ihrer Zustimmung geladen.
                </p>
              </div>

              {showDetails && (
                <div className="space-y-2 border-t pt-3">
                  <div className="flex items-center justify-between py-1.5">
                    <div>
                      <p className="text-sm font-medium">Technisch notwendig</p>
                      <p className="text-xs text-muted-foreground">Session, Anmeldung, Spracheinstellungen, Cookie-Einstellungen</p>
                    </div>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">Immer aktiv</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <div>
                      <p className="text-sm font-medium">Analyse & Statistik</p>
                      <p className="text-xs text-muted-foreground">Anonyme Nutzungsstatistiken (Umami Analytics), Seitenaufrufe, Besucheranzahl</p>
                    </div>
                    <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Zustimmung erforderlich</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  size="sm"
                  onClick={() => saveConsent(true)}
                  className="rounded-lg shadow-sm hover:shadow transition-all"
                >
                  Alle akzeptieren
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => saveConsent(false)}
                  className="rounded-lg"
                >
                  Nur notwendige
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  onClick={() => setShowDetails(!showDetails)}
                >
                  {showDetails ? "Weniger" : "Details"}
                </Button>
                <Link href="/datenschutz" className="text-xs text-muted-foreground hover:text-foreground underline ml-auto transition-colors">
                  Datenschutzerklärung
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
