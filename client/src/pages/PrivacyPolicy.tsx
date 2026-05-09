import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "@/lib/i18n";

export default function PrivacyPolicy() {
  const { t } = useI18n();
  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl py-12">
        <Link href="/">
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8 cursor-pointer">
            <ArrowLeft className="h-4 w-4" />{t("pp.zurückZurStartseite")}</span>
        </Link>

        <article className="prose prose-neutral dark:prose-invert max-w-none mt-6">
          <h1>{t("pp.datenschutzerklärung")}</h1>

          <p>{t("pp.verantwortlicheStelleImSinne")}</p>
          <p>
            <strong>{t("pp.züriGarageAg")}</strong><br />{t("pp.huttenstrasse63")}<br />{t("pp.8006Zürich")}<br />{t("pp.schweiz")}<br />{t("pp.eMail")}<a href="mailto:info@zuerigarage.ch">{t("pp.infoZuerigarageCh")}</a>
          </p>

          <h2>{t("pp.allgemeinerHinweis")}</h2>
          <p>{t("pp.gestütztAufArtikel13")}</p>
          <p>{t("pp.inZusammenarbeitMitUnseren")}</p>
          <p>{t("pp.wirWeisenDaraufHin")}</p>
          <p>{t("pp.durchDieNutzungDieser")}</p>

          <h2>{t("pp.bearbeitungVonPersonendaten")}</h2>
          <p>{t("pp.personendatenSindAlleAngaben")}</p>
          <p>{t("pp.wirBearbeitenPersonendatenIm")}</p>
          <ul>
            <li><strong>{t("pp.einwilligungArt6Abs")}</strong>{t("pp.dieBetroffenePersonHat")}</li>
            <li><strong>{t("pp.vertragserfüllungUndVorvertraglicheAnfragen")}</strong>{t("pp.dieVerarbeitungIstFür")}</li>
            <li><strong>{t("pp.rechtlicheVerpflichtungArt6")}</strong>{t("pp.dieVerarbeitungIstZur")}</li>
            <li><strong>{t("pp.schutzLebenswichtigerInteressenArt")}</strong>{t("pp.dieVerarbeitungIstErforderlich")}</li>
            <li><strong>{t("pp.berechtigteInteressenArt6")}</strong>{t("pp.dieVerarbeitungIstZur1")}</li>
            <li><strong>{t("pp.bewerbungsverfahrenAlsVorvertraglichesBzw")}</strong>{t("pp.soweitImRahmenDes")}</li>
          </ul>
          <p>{t("pp.wirBearbeitenPersonendatenFür")}</p>

          <h2>{t("pp.massgeblicheRechtsgrundlagen")}</h2>
          <p>{t("pp.nachMassgabeDesArt")}</p>

          <h2>{t("pp.sicherheitsmassnahmen")}</h2>
          <p>{t("pp.wirTreffenNachMassgabe")}</p>
          <p>{t("pp.zuDenMassnahmenGehören")}</p>

          <h2>{t("pp.übermittlungVonPersonenbezogenenDaten")}</h2>
          <p>{t("pp.imRahmenUnsererVerarbeitung")}</p>

          <h2>{t("pp.datenverarbeitungInDrittländern")}</h2>
          <p>{t("pp.sofernWirDatenIn")}</p>
          <p>{t("pp.vorbehaltlichAusdrücklicherEinwilligungOder")}<a href="https://ec.europa.eu/info/law/law-topic/data-protection/international-dimension-data-protection_de" target="_blank" rel="noopener noreferrer">{t("pp.informationsseiteDerEuKommission")}</a>).
          </p>

          <h2>{t("pp.datenschutzerklärungFürCookies")}</h2>
          <p>{t("pp.dieseWebsiteVerwendetCookies")}</p>
          <p>{t("pp.dieFolgendenCookieTypen")}</p>
          <ul>
            <li><strong>{t("pp.temporäreCookiesAuchSession")}</strong>{t("pp.temporäreCookiesWerdenSpätestens")}</li>
            <li><strong>{t("pp.permanenteCookies")}</strong>{t("pp.permanenteCookiesBleibenAuch")}</li>
            <li><strong>{t("pp.firstPartyCookies")}</strong>{t("pp.firstPartyCookiesWerden")}</li>
            <li><strong>{t("pp.thirdPartyCookiesAuch")}</strong>{t("pp.drittanbieterCookiesWerdenHauptsächlich")}</li>
            <li><strong>{t("pp.notwendigeAuchEssenzielleOder")}</strong>{t("pp.cookiesKönnenZumEinen")}</li>
            <li><strong>{t("pp.statistikMarketingUndPersonalisierung")}</strong>{t("pp.fernerWerdenCookiesIm")}</li>
          </ul>
          <p>
            <strong>{t("pp.hinweiseZuRechtsgrundlagen")}</strong>{t("pp.aufWelcherRechtsgrundlageWir")}</p>
          <p>
            <strong>{t("pp.speicherdauer")}</strong>{t("pp.sofernWirIhnenKeine")}</p>
          <p>
            <strong>{t("pp.allgemeineHinweiseZumWiderruf")}</strong>{t("pp.abhängigDavonObDie")}<a href="https://optout.aboutads.info" target="_blank" rel="noopener noreferrer">{t("pp.httpsOptoutAboutadsInfo")}</a>{t("pp.und")}<a href="https://www.youronlinechoices.com/" target="_blank" rel="noopener noreferrer">{t("pp.httpsWwwYouronlinechoicesCom")}</a>{t("pp.erklärtWerdenDanebenKönnen")}</p>
          <p>
            <strong>{t("pp.verarbeitungVonCookieDaten")}</strong>{t("pp.wirSetzenEinVerfahren")}</p>
          <p>
            <strong>{t("pp.verarbeiteteDatenarten")}</strong>{t("pp.nutzungsdatenZBBesuchte")}</p>
          <p>
            <strong>{t("pp.betroffenePersonen")}</strong>{t("pp.nutzerZBWebseitenbesucher")}</p>
          <p>
            <strong>{t("pp.rechtsgrundlagen")}</strong>{t("pp.einwilligungArt6Abs1")}</p>

          <h2>{t("pp.datenschutzerklärungFürSslTls")}</h2>
          <p>{t("pp.dieseWebsiteNutztAus")}</p>
          <p>{t("pp.wennDieSslBzw")}</p>

          <h2>{t("pp.datenschutzerklärungFürKontaktformular")}</h2>
          <p>{t("pp.wennSieUnsPer")}</p>

          <h2>{t("pp.datenschutzerklärungFürNewsletterdaten")}</h2>
          <p>{t("pp.wennSieDenAuf")}</p>
          <p>{t("pp.dieErteilteEinwilligungZur")}</p>

          <h2>{t("pp.datenschutzerklärungFürKommentarfunktionAuf")}</h2>
          <p>{t("pp.fürDieKommentarfunktionAuf")}</p>
          <h3>{t("pp.speicherungDerIpAdresse")}</h3>
          <p>{t("pp.unsereKommentarfunktionSpeichertDie")}</p>
          <h3>{t("pp.abonnierenVonKommentaren")}</h3>
          <p>{t("pp.alsNutzerDerSeite")}</p>

          <h2>{t("pp.kostenpflichtigeLeistungen")}</h2>
          <p>{t("pp.zurErbringungKostenpflichtigerLeistungen")}</p>

          <h2>{t("pp.verwendungVonGoogleMaps")}</h2>
          <p>{t("pp.dieseWebsiteNutztDas")}<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{t("pp.diesemLink")}</a>.
          </p>

          <h2>{t("pp.googleAds")}</h2>
          <p>{t("pp.dieseWebsiteNutztDas1")}</p>
          <p>{t("pp.möchtenSieNichtAm")}</p>
          <p>{t("pp.bitteBeachtenSieDass")}</p>

          <h2>{t("pp.einsatzVonGoogleRemarketing")}</h2>
          <p>{t("pp.dieseWebsiteVerwendetDie")}</p>
          <p>{t("pp.nachEigenenAngabenErhebt")}<a href="https://adssettings.google.com/authenticated" target="_blank" rel="noopener noreferrer">{t("pp.googleAdsEinstellungen")}</a>{t("pp.vornehmenAlternativKönnenSie")}<a href="https://optout.networkadvertising.org/" target="_blank" rel="noopener noreferrer">{t("pp.diesemLink")}</a>{t("pp.folgen")}</p>

          <h2>{t("pp.verwendungVonGoogleRecaptcha")}</h2>
          <p>{t("pp.wirNutzenGoogleRecaptcha")}</p>
          <p>{t("pp.dieDatenverarbeitungErfolgtAuf")}<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{t("pp.googleDatenschutzerklärung")}</a>{t("pp.und")}<a href="https://www.google.com/recaptcha/about/" target="_blank" rel="noopener noreferrer">{t("pp.googleRecaptcha")}</a>.
          </p>

          <h2>{t("pp.datenschutzerklärungFürGoogleAnalytics")}</h2>
          <p>{t("pp.dieseWebsiteBenutztGoogle")}</p>
          <p>{t("pp.überDieGewonnenenStatistiken")}</p>
          <p>{t("pp.rechtsgrundlageFürDieNutzung")}</p>
          <p>{t("pp.nurInAusnahmefällenWird")}</p>
          <p>{t("pp.googleAnalyticsVerwendetCookies")}<a href="https://tools.google.com/dlpage/gaoptout?hl=de" target="_blank" rel="noopener noreferrer">{t("pp.googleAnalyticsDeaktivieren")}</a>.
          </p>

          <h2>{t("pp.datenschutzerklärungFürGoogleAdsense")}</h2>
          <p>{t("pp.wirVerwendenAufDieser")}</p>
          <p>{t("pp.googleAdsenseSetztCookies")}</p>
          <p>{t("pp.aufgrundDerEingesetztenMarketing")}</p>
          <p>{t("pp.sieKönnenDieTeilnahme")}<a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">{t("pp.link")}</a>{t("pp.wobeiDieseEinstellungGelöscht")}</p>
          <p>{t("pp.rechtsgrundlageFürDieVerarbeitung")}<a href="https://ads.google.com/intl/de_de/home/" target="_blank" rel="noopener noreferrer">{t("pp.hier")}</a>{t("pp.sowieZumDatenschutzBei")}<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{t("pp.googleAllgemein")}</a>{t("pp.alternativKönnenSieDie")}<a href="https://www.networkadvertising.org/" target="_blank" rel="noopener noreferrer">{t("pp.diesemLink")}</a>{t("pp.besuchen")}</p>

          <h2>{t("pp.datenschutzerklärungFürDieNutzung")}</h2>
          <p>{t("pp.dieseWebsiteNutztZur")}</p>
          <p>{t("pp.weitereInformationenZuGoogle")}<a href="https://developers.google.com/fonts/faq" target="_blank" rel="noopener noreferrer">{t("pp.googleFontsFaq")}</a>{t("pp.undInDer")}<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{t("pp.datenschutzerklärungVonGoogle")}</a>.
          </p>

          <h2>{t("pp.googleTagManager")}</h2>
          <p>{t("pp.googleTagManagerIst")}<a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer">{t("pp.nutzungsrichtlinien")}</a>.
          </p>

          <h2>{t("pp.datenschutzerklärungFürFacebook")}</h2>
          <p>{t("pp.dieseWebsiteVerwendetFunktionen")}<a href="https://www.facebook.com/about/privacy" target="_blank" rel="noopener noreferrer">{t("pp.facebookDatenschutz")}</a>.
          </p>

          <h2>{t("pp.datenschutzerklärungFürInstagram")}</h2>
          <p>{t("pp.aufUnsererWebsiteSind")}</p>
          <p>{t("pp.weitereInformationenHierzuFinden")}<a href="https://help.instagram.com/155833707900388" target="_blank" rel="noopener noreferrer">{t("pp.datenschutzerklärungVonInstagram")}</a>.
          </p>

          <h2>{t("pp.datenschutzerklärungFürLinkedin")}</h2>
          <p>{t("pp.wirSetzenInnerhalbUnseres")}</p>
          <p>{t("pp.dieseVerwendenCookiesAlso")}</p>
          <p>{t("pp.erfasstWerdenDadurchZ")}</p>
          <p>{t("pp.dieDurchDasCookie")}</p>
          <p>{t("pp.sieKönnenDieSpeicherung")}<a href="https://www.linkedin.com/psettings/guest-controls/retargeting-opt-out" target="_blank" rel="noopener noreferrer">{t("pp.hierBeiLinkedin")}</a>{t("pp.widersprechen")}</p>
          <p>{t("pp.wirNutzenLinkedinAnalytics")}</p>
          <p>{t("pp.informationenDesDrittanbietersLinkedin")}<a href="https://legal.linkedin.com/pages-joint-controller-addendum" target="_blank" rel="noopener noreferrer">{t("pp.nutzervereinbarung")}</a>{t("pp.und")}<a href="https://www.linkedin.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">{t("pp.datenschutzerklärung")}</a>.
          </p>

          <h2>{t("pp.externeZahlungsdienstleister")}</h2>
          <p>{t("pp.dieseWebsiteSetztExterne")}</p>
          <p>{t("pp.imRahmenDerErfüllung")}</p>
          <p>{t("pp.zuDenDurchDie")}</p>
          <p>{t("pp.fürDieZahlungsgeschäfteGelten")}</p>

          <h2>{t("pp.datenschutzerklärungFürYoutube")}</h2>
          <p>{t("pp.aufDieserWebsiteSind")}</p>
          <p>{t("pp.ihreRechtlicheVereinbarungMit")}<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{t("pp.bestimmungenUndBedingungen")}</a>{t("pp.dieseBestimmungenBildenEine")}</p>

          <h2>{t("pp.änderungen")}</h2>
          <p>{t("pp.wirKönnenDieseDatenschutzerklärung")}</p>

          <h2>{t("pp.fragenAnDenDatenschutzbeauftragten")}</h2>
          <p>{t("pp.wennSieFragenZum")}</p>

          <p className="text-sm text-muted-foreground mt-8">{t("pp.quelle")}<a href="https://www.swissanwalt.ch" target="_blank" rel="noopener noreferrer">{t("pp.swissanwalt")}</a>
          </p>
        </article>
      </div>
    </div>
  );
}
