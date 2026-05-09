import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import { CircleDot, CalendarDays, Clock, ArrowRight, MapPin, Phone, Mail, ExternalLink } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n, LanguageSwitcher } from "@/lib/i18n";

export default function Home() {
  const [, setLocation] = useLocation();

  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Language Switcher */}
      <div className="absolute top-4 right-4 z-10">
        <LanguageSwitcher />
      </div>

      {/* Hero Section with gradient */}
      <div className="relative overflow-hidden">
        {/* Subtle gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-50 via-white to-zinc-100" />
        {/* Decorative circles */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary/[0.03]" />
        <div className="absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-primary/[0.02]" />

        <div className="relative max-w-4xl mx-auto px-4 py-20 sm:py-28">
          <div className="text-center space-y-8">
            {/* Logo/Icon with animated ring */}
            <div className="inline-flex p-4 rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20 ring-1 ring-primary/10">
              <CircleDot className="h-9 w-9" />
            </div>
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight bg-gradient-to-b from-foreground to-foreground/70 bg-clip-text text-transparent">
                {t("home.title")}
              </h1>
              <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
                {t("home.subtitle")}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                onClick={() => setLocation("/termine")}
                className="text-base px-10 py-6 shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-200 rounded-xl"
              >
                {t("home.bookNow")}
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-4xl mx-auto px-4 py-16 sm:py-20 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <Card className="group border-0 shadow-sm hover:shadow-md bg-card transition-all duration-300 hover:-translate-y-1">
            <CardContent className="pt-8 pb-6 text-center space-y-4">
              <div className="inline-flex p-3.5 rounded-xl bg-primary/10 group-hover:bg-primary/15 group-hover:scale-110 transition-all duration-300">
                <CalendarDays className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-base">{t("home.feature1.title")}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("home.feature1.desc")}
              </p>
            </CardContent>
          </Card>
          <Card className="group border-0 shadow-sm hover:shadow-md bg-card transition-all duration-300 hover:-translate-y-1">
            <CardContent className="pt-8 pb-6 text-center space-y-4">
              <div className="inline-flex p-3.5 rounded-xl bg-primary/10 group-hover:bg-primary/15 group-hover:scale-110 transition-all duration-300">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-base">{t("home.feature2.title")}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("home.feature2.desc")}
              </p>
            </CardContent>
          </Card>
          <Card className="group border-0 shadow-sm hover:shadow-md bg-card transition-all duration-300 hover:-translate-y-1">
            <CardContent className="pt-8 pb-6 text-center space-y-4">
              <div className="inline-flex p-3.5 rounded-xl bg-primary/10 group-hover:bg-primary/15 group-hover:scale-110 transition-all duration-300">
                <CircleDot className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-base">{t("home.feature3.title")}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("home.feature3.desc")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Spacer to push footer down */}
      <div className="flex-1" />

      {/* Footer with contact info */}
      <div className="border-t bg-zinc-50/80">
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {/* Company Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10">
                  <CircleDot className="h-4 w-4 text-primary" />
                </div>
                <span className="font-semibold text-sm">Züri Garage AG</span>
              </div>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>Huttenstrasse 63<br />8006 Zürich</span>
                </div>
              </div>
            </div>

            {/* Contact */}
            <div className="space-y-3">
              <span className="font-semibold text-sm">Kontakt</span>
              <div className="space-y-2 text-sm text-muted-foreground">
                <a href="tel:+41444501313" className="flex items-center gap-2 hover:text-foreground transition-colors">
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>044 450 13 13</span>
                </a>
                <a href="mailto:info@zuerigarage.ch" className="flex items-center gap-2 hover:text-foreground transition-colors">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>info@zuerigarage.ch</span>
                </a>
                <a href="https://www.zuerigarage.ch" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-foreground transition-colors">
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span>www.zuerigarage.ch</span>
                </a>
              </div>
            </div>

            {/* Opening Hours */}
            <div className="space-y-3">
              <span className="font-semibold text-sm">Öffnungszeiten</span>
              <div className="space-y-1.5 text-sm text-muted-foreground">
                <div className="flex justify-between">
                  <span>Mo – Fr</span>
                  <span>07:30 – 12:00</span>
                </div>
                <div className="flex justify-between">
                  <span></span>
                  <span>13:30 – 17:30</span>
                </div>
                <div className="flex justify-between">
                  <span>Sa – So</span>
                  <span className="text-muted-foreground/60">Geschlossen</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="mt-8 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>&copy; {new Date().getFullYear()} Züri Garage AG – {t("home.footer.desc")}</span>
            <button
              onClick={() => setLocation("/datenschutz")}
              className="hover:text-foreground underline-offset-4 hover:underline transition-colors"
            >
              Datenschutzerklärung
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
