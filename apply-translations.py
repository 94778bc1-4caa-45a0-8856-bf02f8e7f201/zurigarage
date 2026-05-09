#!/usr/bin/env python3
"""Apply t() translations to AdminSettings.tsx for SocialMedia, Iframe, Rela, and main component."""

import re

with open('client/src/pages/AdminSettings.tsx', 'r') as f:
    content = f.read()

# ─── SocialMediaSettingsTab ───────────────────────────────────────────────

# Add const { t } = useI18n(); to SocialMediaSettingsTab
content = content.replace(
    'function SocialMediaSettingsTab() {\n  const utils = trpc.useUtils();',
    'function SocialMediaSettingsTab() {\n  const { t } = useI18n();\n  const utils = trpc.useUtils();'
)

# Toast messages in saveBatch
content = content.replace(
    'toast.success("Social-Media-Konfiguration gespeichert");',
    'toast.success(t("set.socialConfigSaved"));'
)

# saveFacebook error
content = content.replace(
    'if (entries.length === 0) return toast.error("Bitte füllen Sie mindestens ein Feld aus");\n    saveBatch.mutate({ entries });\n  };\n\n  const saveInstagram',
    'if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));\n    saveBatch.mutate({ entries });\n  };\n\n  const saveInstagram'
)

# saveInstagram error  
content = content.replace(
    'if (entries.length === 0) return toast.error("Bitte f\\u00fcllen Sie mindestens ein Feld aus");\n    saveBatch.mutate({ entries });\n  };\n\n  const saveTikTok',
    'if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));\n    saveBatch.mutate({ entries });\n  };\n\n  const saveTikTok'
)

# saveTikTok error
content = content.replace(
    'if (entries.length === 0) return toast.error("Bitte f\\u00fcllen Sie mindestens ein Feld aus");\n    saveBatch.mutate({ entries });\n  };\n\n  // Test connection',
    'if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));\n    saveBatch.mutate({ entries });\n  };\n\n  // Test connection'
)

# Test connection toasts
content = content.replace(
    'onSuccess: (r) => r.success ? toast.success(`Facebook verbunden: ${r.pageName}`) : toast.error(r.error || "Verbindung fehlgeschlagen"),',
    'onSuccess: (r) => r.success ? toast.success(`${t("set.fbConnected")} ${r.pageName}`) : toast.error(r.error || t("set.connFailed")),',
)
content = content.replace(
    'onSuccess: (r) => r.success ? toast.success(`Instagram verbunden: @${r.username}`) : toast.error(r.error || "Verbindung fehlgeschlagen"),',
    'onSuccess: (r) => r.success ? toast.success(`${t("set.igConnected")} @${r.username}`) : toast.error(r.error || t("set.connFailed")),',
)
content = content.replace(
    'onSuccess: (r) => r.success ? toast.success(`TikTok verbunden: ${r.username}`) : toast.error(r.error || "Verbindung fehlgeschlagen"),',
    'onSuccess: (r) => r.success ? toast.success(`${t("set.tkConnected")} ${r.username}`) : toast.error(r.error || t("set.connFailed")),',
)

# Social Media Status Overview card title
content = content.replace(
    '            Social Media – Verbindungsstatus\n          </CardTitle>',
    '            {t("set.socialStatus")}\n          </CardTitle>'
)

# Connected/Not connected badges in status overview
# Facebook connected
content = content.replace(
    '<CheckCircle2 className="h-3 w-3 mr-1" /> Verbunden\n                      {status.facebook.pageName',
    '<CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}\n                      {status.facebook.pageName'
)
# Facebook not connected
content = content.replace(
    '<XCircle className="h-3 w-3 mr-1" /> Nicht verbunden\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n            <div className="flex items-center gap-3 p-3 rounded-lg border">\n              <div className={`p-2 rounded-lg ${status?.instagram',
    '<XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n            <div className="flex items-center gap-3 p-3 rounded-lg border">\n              <div className={`p-2 rounded-lg ${status?.instagram'
)

# Instagram connected
content = content.replace(
    '<CheckCircle2 className="h-3 w-3 mr-1" /> Verbunden\n                      {status.instagram.accountName',
    '<CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}\n                      {status.instagram.accountName'
)
# Instagram not connected
content = content.replace(
    '<XCircle className="h-3 w-3 mr-1" /> Nicht verbunden\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n            <div className="flex items-center gap-3 p-3 rounded-lg border">\n              <div className={`p-2 rounded-lg ${status?.tiktok',
    '<XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n            <div className="flex items-center gap-3 p-3 rounded-lg border">\n              <div className={`p-2 rounded-lg ${status?.tiktok'
)

# TikTok connected
content = content.replace(
    '<CheckCircle2 className="h-3 w-3 mr-1" /> Verbunden\n                      {status.tiktok.accountName',
    '<CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}\n                      {status.tiktok.accountName'
)
# TikTok not connected
content = content.replace(
    '<XCircle className="h-3 w-3 mr-1" /> Nicht verbunden\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n          </div>',
    '<XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}\n                    </Badge>\n                  )}\n                </div>\n              </div>\n            </div>\n          </div>'
)

# Setup Guide title
content = content.replace(
    'Facebook & Instagram verbinden – Anleitung',
    '{t("set.fbIgGuideTitle")}'
)

# Prerequisites
content = content.replace(
    '<p className="font-medium text-foreground">Voraussetzungen:</p>',
    '<p className="font-medium text-foreground">{t("set.prerequisites")}</p>'
)

# Prereq items
content = content.replace(
    'Eine <strong className="text-foreground">Facebook-Seite</strong> für Ihr Unternehmen (nicht Ihr persönliches Profil)',
    '{t("set.prereqFbPage")}'
)
content = content.replace(
    'Ein <strong className="text-foreground">Instagram Business-Konto</strong>, das mit Ihrer Facebook-Seite verknüpft ist',
    '{t("set.prereqIgBiz")}'
)
content = content.replace(
    'Ein <strong className="text-foreground">Meta Developer-Konto</strong> auf <a href="https://developers.facebook.com"',
    '{t("set.prereqMetaDev")} <a href="https://developers.facebook.com"'
)

# How to get credentials
content = content.replace(
    '<p className="font-medium text-foreground pt-2">So erhalten Sie die Zugangsdaten:</p>',
    '<p className="font-medium text-foreground pt-2">{t("set.howToGetCreds")}</p>'
)

# Facebook config card
content = content.replace(
    '            Facebook-Konfiguration\n          </CardTitle>',
    '            {t("set.fbConfig")}\n          </CardTitle>'
)
content = content.replace(
    'Verbinden Sie Ihre Facebook-Seite, um Posts direkt aus dem Marketing-Bereich zu veröffentlichen.',
    '{t("set.fbConfigDesc")}'
)

# Labels in Facebook form
content = content.replace(
    '<Label>Seitenname (optional, zur Anzeige)</Label>\n              <Input\n                placeholder="Züri Garage"\n                value={fbForm.page_name}',
    '<Label>{t("set.pageNameOpt")}</Label>\n              <Input\n                placeholder="Züri Garage"\n                value={fbForm.page_name}'
)
content = content.replace(
    '<Label>Page ID</Label>\n              <Input\n                placeholder="123456789012345"\n                value={fbForm.page_id}',
    '<Label>{t("set.pageId")}</Label>\n              <Input\n                placeholder="123456789012345"\n                value={fbForm.page_id}'
)
content = content.replace(
    'Finden Sie unter Facebook-Seite → Info → Page ID',
    '{t("set.pageIdHint")}'
)
content = content.replace(
    '<Label>Page Access Token</Label>',
    '<Label>{t("set.pageAccessToken")}</Label>'
)

# Save Facebook button
content = content.replace(
    'Facebook-Konfiguration speichern\n            </Button>',
    '{t("set.saveFbConfig")}\n            </Button>',
    1  # only first occurrence
)
# Test connection button (first occurrence - Facebook)
content = content.replace(
    'Verbindung testen\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* Instagram Configuration */}',
    '{t("set.testConnection")}\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* Instagram Configuration */}'
)

# Instagram config card
content = content.replace(
    '            Instagram-Konfiguration\n          </CardTitle>',
    '            {t("set.igConfig")}\n          </CardTitle>'
)
content = content.replace(
    'Verbinden Sie Ihr Instagram Business-Konto. Instagram nutzt die Facebook Graph API – Sie benötigen ein verknüpftes Facebook-Konto.',
    '{t("set.igConfigDesc")}'
)

# Labels in Instagram form
content = content.replace(
    '<Label>Kontoname (optional, zur Anzeige)</Label>\n              <Input\n                placeholder="zuerigarage"\n                value={igForm.account_name}',
    '<Label>{t("set.accountNameOpt")}</Label>\n              <Input\n                placeholder="zuerigarage"\n                value={igForm.account_name}'
)
content = content.replace(
    '<Label>Instagram Business Account ID</Label>',
    '<Label>{t("set.igBizAccountId")}</Label>'
)
content = content.replace(
    'Abrufbar via Graph API: GET /{"{page-id}"}?fields=instagram_business_account',
    '{t("set.igBizAccountIdHint")}'
)
content = content.replace(
    '<Label>Access Token (optional, falls anders als Facebook)</Label>',
    '<Label>{t("set.igAccessTokenOpt")}</Label>'
)
content = content.replace(
    'Leer lassen, wenn der Facebook Page Access Token auch für Instagram verwendet werden soll.',
    '{t("set.igAccessTokenHint")}'
)

# Save Instagram button
content = content.replace(
    'Instagram-Konfiguration speichern\n            </Button>',
    '{t("set.saveIgConfig")}\n            </Button>'
)
# Test connection button (Instagram)
content = content.replace(
    'Verbindung testen\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* TikTok Configuration */}',
    '{t("set.testConnection")}\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* TikTok Configuration */}'
)

# TikTok config card
content = content.replace(
    '            TikTok-Konfiguration\n          </CardTitle>',
    '            {t("set.tkConfig")}\n          </CardTitle>'
)
content = content.replace(
    'Verbinden Sie Ihr TikTok Business-Konto. Sie ben\\u00f6tigen einen Access Token und Ihre Open ID von der TikTok Developer Platform.',
    '{t("set.tkConfigDesc")}'
)

# Labels in TikTok form
content = content.replace(
    '<Label>Kontoname (optional, zur Anzeige)</Label>\n              <Input\n                placeholder="zuerigarage"\n                value={tkForm.account_name}',
    '<Label>{t("set.accountNameOpt")}</Label>\n              <Input\n                placeholder="zuerigarage"\n                value={tkForm.account_name}'
)
content = content.replace(
    '<Label>Open ID</Label>',
    '<Label>{t("set.openId")}</Label>'
)
content = content.replace(
    '<Label>Access Token</Label>',
    '<Label>{t("set.accessToken")}</Label>'
)

# Save TikTok button
content = content.replace(
    'TikTok-Konfiguration speichern\n            </Button>',
    '{t("set.saveTkConfig")}\n            </Button>'
)
# Test connection button (TikTok)
content = content.replace(
    'Verbindung testen\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* TikTok Setup Guide */}',
    '{t("set.testConnection")}\n            </Button>\n          </div>\n        </CardContent>\n      </Card>\n\n      {/* TikTok Setup Guide */}'
)

# TikTok Setup Guide
content = content.replace(
    '            TikTok einrichten\n          </CardTitle>',
    '            {t("set.tkSetup")}\n          </CardTitle>'
)

# ─── IframeCodeTab ────────────────────────────────────────────────────────

# Add const { t } = useI18n(); to IframeCodeTab
content = content.replace(
    'function IframeCodeTab() {\n  const iframeCode',
    'function IframeCodeTab() {\n  const { t } = useI18n();\n  const iframeCode'
)

# iframe card title and description
content = content.replace(
    '          Website-Einbindung (iframe)\n        </CardTitle>\n        <CardDescription>\n          Kopieren Sie den folgenden Code und fügen Sie ihn auf Ihrer Website (z.B. www.zurigarage.info) ein.',
    '          {t("set.iframeTitle")}\n        </CardTitle>\n        <CardDescription>\n          {t("set.iframeDesc")}'
)

# Copy button
content = content.replace(
    'toast.success("Code kopiert!");\n            }}\n          >\n            Kopieren',
    'toast.success(t("set.codeCopied"));\n            }}\n          >\n            {t("set.copy")}'
)

# ─── RelaSettingsTab ──────────────────────────────────────────────────────

# Add const { t } = useI18n(); to RelaSettingsTab
content = content.replace(
    'function RelaSettingsTab() {\n  const relaStatus',
    'function RelaSettingsTab() {\n  const { t } = useI18n();\n  const relaStatus'
)

# Toast messages in RelaSettingsTab
content = content.replace(
    'toast.success(`Verbindung erfolgreich: ${data.customerName || "OK"}`);',
    'toast.success(`${t("set.connSuccess")} ${data.customerName || "OK"}`);'
)
content = content.replace(
    'toast.error(`Verbindung fehlgeschlagen: ${data.error}`);',
    'toast.error(`${t("set.connFailedMsg")} ${data.error}`);'
)
content = content.replace(
    'toast.success(`${data.orderedCount} Bestellung(en) ausgelöst`);',
    'toast.success(`${data.orderedCount} ${t("set.ordersTriggered")}`);'
)
content = content.replace(
    'toast.info("Keine Bestellungen nötig (keine Termine mit Einlagerung morgen)");',
    'toast.info(t("set.noOrdersNeeded"));'
)
content = content.replace(
    'toast.success("Passwort-Änderung wurde erfasst. Timer zurückgesetzt.");',
    'toast.success(t("set.pwChangedSuccess"));'
)

# Rela card title and description
content = content.replace(
    '            Rela Partner-System\n          </CardTitle>\n          <CardDescription>\n            Verbindung zum externen Reifen-/Räderlager bei Rela (SD Nord)',
    '            {t("set.relaSystem")}\n          </CardTitle>\n          <CardDescription>\n            {t("set.relaDesc")}'
)

# Configured/Not configured
content = content.replace(
    '{relaStatus.data?.configured ? "Konfiguriert" : "Nicht konfiguriert"}',
    '{relaStatus.data?.configured ? t("set.configured") : t("set.notConfigured")}'
)

# Test connection button in Rela
content = content.replace(
    'Verbindung testen\n              </Button>\n            </div>\n          </div>\n\n          {/* Credentials Info */}',
    '{t("set.testConn")}\n              </Button>\n            </div>\n          </div>\n\n          {/* Credentials Info */}'
)

# Credentials section
content = content.replace(
    '              Zugangsdaten\n            </h4>\n            <p className="text-sm text-muted-foreground">\n              Die Rela-Zugangsdaten (URL, Benutzername, Passwort) werden sicher als\n              Umgebungsvariablen gespeichert. Änderungen können in den Secrets-Einstellungen\n              vorgenommen werden.',
    '              {t("set.credentials")}\n            </h4>\n            <p className="text-sm text-muted-foreground">\n              {t("set.relaCredsInfo")}'
)

# URL/Username/Password labels
content = content.replace(
    '<Label className="text-xs text-muted-foreground">URL</Label>',
    '<Label className="text-xs text-muted-foreground">{t("set.url")}</Label>'
)
content = content.replace(
    '<Label className="text-xs text-muted-foreground">Benutzername</Label>',
    '<Label className="text-xs text-muted-foreground">{t("set.username")}</Label>'
)
content = content.replace(
    '<Label className="text-xs text-muted-foreground">Passwort</Label>',
    '<Label className="text-xs text-muted-foreground">{t("set.password")}</Label>'
)

# Auto-Order section
content = content.replace(
    '              Automatische Bestellung\n            </h4>\n            <p className="text-sm text-muted-foreground">\n              Das System prüft alle 30 Minuten, ob morgen Termine mit Einlagerung anstehen.\n              Wenn ja, werden die Reifen/Räder automatisch bei Rela bestellt, damit sie\n              rechtzeitig eintreffen.',
    '              {t("set.autoOrder")}\n            </h4>\n            <p className="text-sm text-muted-foreground">\n              {t("set.autoOrderDesc")}'
)

# Check & order button
content = content.replace(
    'Jetzt prüfen & bestellen\n              </Button>',
    '{t("set.checkAndOrder")}\n              </Button>'
)

# Password Rotation section
content = content.replace(
    '              Passwort-Rotation\n            </h4>',
    '              {t("set.pwRotation")}\n            </h4>'
)

# Password overdue warning
content = content.replace(
    'Passwort ist {passwordStatus.data.daysOld} Tage alt!',
    '{t("set.pwOldDays").replace("{days}", String(passwordStatus.data.daysOld))}'
)
content = content.replace(
    'Empfehlung: Ändern Sie das Rela-Passwort alle 90 Tage.',
    '{t("set.pwRecommend")}'
)
content = content.replace(
    'Zuletzt geändert: {passwordStatus.data.changedAt\n                      ? new Date(passwordStatus.data.changedAt).toLocaleDateString("de-CH")\n                      : "Unbekannt"}',
    '{t("set.lastChanged")} {passwordStatus.data.changedAt\n                      ? new Date(passwordStatus.data.changedAt).toLocaleDateString("de-CH")\n                      : t("set.unknown")}'
)

# Password age not recorded
content = content.replace(
    'Passwort-Alter nicht erfasst',
    '{t("set.pwAgeNotRecorded")}'
)
content = content.replace(
    'Klicken Sie unten auf "Passwort geändert", wenn Sie das Passwort kürzlich geändert haben.',
    '{t("set.pwAgeNotRecordedHint")}'
)

# Password OK
content = content.replace(
    'Passwort ist {passwordStatus.data?.daysOld} Tage alt (max. 90 Tage empfohlen)',
    '{t("set.pwOk").replace("{days}", String(passwordStatus.data?.daysOld))}'
)

# Password changed button
content = content.replace(
    'Passwort geändert\n              </Button>\n              <span className="text-xs text-muted-foreground">\n                Klicken Sie hier, nachdem Sie das Passwort im Rela-System geändert haben',
    '{t("set.pwChanged")}\n              </Button>\n              <span className="text-xs text-muted-foreground">\n                {t("set.pwChangedHint")}'
)

# Security Status section
content = content.replace(
    '              Sicherheitsstatus\n            </h4>',
    '              {t("set.securityStatus")}\n            </h4>'
)
content = content.replace(
    'Credentials serverseitig gespeichert',
    '{t("set.secCredServer")}'
)
content = content.replace(
    'Rate Limiting aktiv (30 Req/Min)',
    '{t("set.secRateLimit")}'
)
content = content.replace(
    'Audit-Logging für alle Zugriffe',
    '{t("set.secAuditLog")}'
)
content = content.replace(
    'Input-Validierung (Kontrollschild)',
    '{t("set.secInputVal")}'
)
content = content.replace(
    'Session-Timeout (15 Min)',
    '{t("set.secSessionTimeout")}'
)
content = content.replace(
    'Fehler-Benachrichtigung an Admin',
    '{t("set.secErrorNotify")}'
)

# Recommendations
content = content.replace(
    '                Empfehlungen\n              </h5>',
    '                {t("set.recommendations")}\n              </h5>'
)
content = content.replace(
    'Bitten Sie Rela/SD Nord, den Zugang auf Ihre Server-IP zu beschränken',
    '{t("set.recIpRestrict")}'
)
content = content.replace(
    'Ändern Sie das Rela-Passwort regelmässig (mind. alle 90 Tage)',
    '{t("set.recPwChange")}'
)
content = content.replace(
    'Prüfen Sie den Aktivitätsverlauf regelmässig auf ungewöhnliche Zugriffe',
    '{t("set.recAuditCheck")}'
)

# How it works
content = content.replace(
    '              So funktioniert die Integration\n            </h4>',
    '              {t("set.howItWorks")}\n            </h4>'
)
content = content.replace(
    'Kundendetail-Seite zeigt automatisch extern eingelagerte Reifen/Räder an (per Kontrollschild)',
    '{t("set.howStep1")}'
)
content = content.replace(
    'Manuelle Bestellung: "Bestellen" Button bei jedem Radsatz mit Datumswahl',
    '{t("set.howStep2")}'
)
content = content.replace(
    'Automatische Bestellung: System bestellt 1 Tag vor dem Termin',
    '{t("set.howStep3")}'
)
content = content.replace(
    'Bestellverlauf wird in der Datenbank protokolliert',
    '{t("set.howStep4")}'
)
content = content.replace(
    'Alle Zugriffe werden im Aktivitätsverlauf protokolliert (Audit-Trail)',
    '{t("set.howStep5")}'
)
content = content.replace(
    'Bei Fehlern wird der Admin automatisch benachrichtigt',
    '{t("set.howStep6")}'
)

# ─── Main AdminSettings Component ───────────────────────────────────────────

# Add const { t } = useI18n(); to main component
content = content.replace(
    'export default function AdminSettings() {\n  return (',
    'export default function AdminSettings() {\n  const { t } = useI18n();\n  return ('
)

# Title and subtitle
content = content.replace(
    '          Einstellungen\n        </h1>\n        <p className="text-muted-foreground mt-1">\n          Geschäftszeiten, Kommunikationskanäle, Social Media und Website-Integration verwalten',
    '          {t("set.title")}\n        </h1>\n        <p className="text-muted-foreground mt-1">\n          {t("set.subtitle")}'
)

# Tab triggers
content = content.replace(
    '<span className="hidden sm:inline">Geschäftszeiten</span>\n            <span className="sm:hidden">Zeiten</span>',
    '<span className="hidden sm:inline">{t("set.tabHours")}</span>\n            <span className="sm:hidden">{t("set.tabHoursShort")}</span>'
)
content = content.replace(
    '<span className="hidden sm:inline">Kommunikation</span>\n            <span className="sm:hidden">Komm.</span>',
    '<span className="hidden sm:inline">{t("set.tabComm")}</span>\n            <span className="sm:hidden">{t("set.tabCommShort")}</span>'
)
content = content.replace(
    '<span className="hidden sm:inline">Social Media</span>\n            <span className="sm:hidden">Social</span>',
    '<span className="hidden sm:inline">{t("set.tabSocial")}</span>\n            <span className="sm:hidden">{t("set.tabSocialShort")}</span>'
)
content = content.replace(
    '<span className="hidden sm:inline">Einbindung</span>\n            <span className="sm:hidden">Code</span>',
    '<span className="hidden sm:inline">{t("set.tabEmbed")}</span>\n            <span className="sm:hidden">{t("set.tabEmbedShort")}</span>'
)
content = content.replace(
    '<span className="hidden sm:inline">Rela Partner</span>\n            <span className="sm:hidden">Rela</span>',
    '<span className="hidden sm:inline">{t("set.tabRela")}</span>\n            <span className="sm:hidden">{t("set.tabRelaShort")}</span>'
)

with open('client/src/pages/AdminSettings.tsx', 'w') as f:
    f.write(content)

# Count remaining German strings (rough check)
german_count = 0
for line in content.split('\n'):
    if any(w in line for w in ['Generieren Sie', 'Gehen Sie zu', 'Aktivieren Sie', 'Kopieren Sie', 'Ihre TikTok']):
        if 't("' not in line:
            german_count += 1

print(f"Done. Remaining German strings in guide sections: ~{german_count}")
print("File written successfully.")
