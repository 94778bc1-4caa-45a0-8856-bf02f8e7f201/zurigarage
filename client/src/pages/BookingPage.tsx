import { useState, useMemo, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Phone,
  Mail,
  CircleDot,
  Warehouse,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Loader2,
  CalendarDays,
  Car,
  Search,
  MessageSquare,
  FileText,
  Ruler,
  SwissFranc,
  Info,
  Shield,
  Sparkles,
  Package,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  SERVICE_TYPES,
  VEHICLE_TYPES,
  COMMON_TIRE_SIZES,
  RIM_TYPES,
  PRICES_RAEDERMONTAGE,
  PRICES_REIFENMONTAGE_EINGELAGERT,
  PRICES_REIFENMONTAGE_EXTERN,
  PRICES_EXTRAS,
  calculatePrice,
  getZurichHolidays,
  getSwissNow,
  getEarliestStorageBookingDate,
} from "@shared/booking";
import { de, fr, enUS, it } from "date-fns/locale";
import { useI18n, LanguageSwitcher } from "@/lib/i18n";

type Step = 1 | 2 | 3 | 4 | 5;

const DATE_LOCALES = { de, fr, en: enUS, it } as const;

export default function BookingPage() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState<Step>(1);

  const STEP_LABELS: Record<Step, string> = {
    1: t("booking.step1"),
    2: t("booking.step2"),
    3: t("booking.step3"),
    4: t("booking.step4"),
    5: t("booking.step5"),
  };

  // Form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [serviceType, setServiceType] = useState<"reifenmontage" | "raedermontage" | "">("");
  const [vehicleType, setVehicleType] = useState("");
  const [tireSize, setTireSize] = useState("");
  const [tireSizeCustom, setTireSizeCustom] = useState("");
  const [customerRemarks, setCustomerRemarks] = useState("");
  const [hasStorage, setHasStorage] = useState<boolean | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedSlot, setSelectedSlot] = useState<string>("");

  // Pricing fields
  const [rimType, setRimType] = useState<"stahlfelgen" | "alufelgen" | "">("");
  const [tireSource, setTireSource] = useState<"eingelagert" | "extern" | "">("");
  const [sizeCategory, setSizeCategory] = useState<"bis_17" | "ab_18" | "">("");
  const [isRunflat, setIsRunflat] = useState(false);
  const [wheelCount, setWheelCount] = useState(4);

  // Returning customer lookup
  const [lookupValue, setLookupValue] = useState("");
  const [lookupTriggered, setLookupTriggered] = useState(false);
  const [customerPrefilled, setCustomerPrefilled] = useState(false);

  // Automatic storage check
  const [storageChecked, setStorageChecked] = useState(false);
  const [dismissedUpselling, setDismissedUpselling] = useState(false);
  const storageCheckQuery = trpc.storage.checkByLicensePlate.useQuery(
    { licensePlate: licensePlate.trim().toUpperCase() },
    { enabled: licensePlate.trim().length >= 4 && !storageChecked }
  );

  // Rela live lookup
  const [relaPlate, setRelaPlate] = useState("");
  const [relaSearchTriggered, setRelaSearchTriggered] = useState(false);
  const relaLookupQuery = trpc.booking.relaLookup.useQuery(
    { licensePlate: relaPlate.trim() },
    { enabled: relaSearchTriggered && relaPlate.trim().length >= 4, retry: false }
  );

  // Prefill relaPlate from licensePlate entered in step 1
  useEffect(() => {
    if (licensePlate.trim().length >= 4 && !relaPlate) {
      setRelaPlate(licensePlate.trim().toUpperCase());
    }
  }, [licensePlate, relaPlate]);

  useEffect(() => {
    if (storageCheckQuery.data && !storageChecked && step === 3) {
      if (storageCheckQuery.data.hasStorage) {
        setHasStorage(true);
        setStorageChecked(true);
        toast.success(t("booking.storageDetected"));
      }
    }
  }, [storageCheckQuery.data, storageChecked, step, t]);

  const returningCustomerQuery = trpc.booking.findReturningCustomer.useQuery(
    { identifier: lookupValue },
    { enabled: lookupTriggered && lookupValue.length >= 2 }
  );

  useEffect(() => {
    if (returningCustomerQuery.data && !customerPrefilled) {
      const c = returningCustomerQuery.data;
      setName(c.customerName || "");
      setPhone(c.customerPhone || "");
      setEmail(c.customerEmail || "");
      setLicensePlate(c.licensePlate || "");
      setVehicleType(c.vehicleType || "");
      setTireSize(c.tireSize || "");
      setHasStorage(c.hasStorage ?? null);
      setCustomerPrefilled(true);
      toast.success(t("booking.returningFound"));
    }
  }, [returningCustomerQuery.data, customerPrefilled, t]);

  const handleLookup = () => {
    if (lookupValue.trim().length >= 2) {
      setLookupTriggered(true);
      setCustomerPrefilled(false);
    }
  };

  // Date string for API
  const dateStr = selectedDate
    ? `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
    : "";

  // Holidays - Swiss time
  const swissNow = useMemo(() => getSwissNow(), []);
  const currentYear = swissNow.getFullYear();
  const holidays = useMemo(() => {
    return [...getZurichHolidays(currentYear), ...getZurichHolidays(currentYear + 1)];
  }, [currentYear]);

  const holidayDates = useMemo(() => {
    return new Set(holidays.map((h) => h.date));
  }, [holidays]);

  const swissToday = useMemo(() => {
    const s = getSwissNow();
    s.setHours(0, 0, 0, 0);
    return s;
  }, []);

  // Calculate earliest storage booking date (72h / 3 Arbeitstage rule)
  const earliestStorageDate = useMemo(() => {
    if (hasStorage) {
      return getEarliestStorageBookingDate();
    }
    return null;
  }, [hasStorage]);

  const disabledDays = useCallback(
    (date: Date) => {
      const day = date.getDay();
      if (day === 0 || day === 6) return true;
      const ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      if (holidayDates.has(ds)) return true;
      const dateOnly = new Date(date);
      dateOnly.setHours(0, 0, 0, 0);
      if (dateOnly < swissToday) return true;
      // 72h rule for stored tires (3 Arbeitstage)
      if (earliestStorageDate && ds < earliestStorageDate) return true;
      return false;
    },
    [holidayDates, swissToday, earliestStorageDate]
  );

  // Slots query
  const slotsQuery = trpc.booking.getAvailableSlots.useQuery(
    { date: dateStr },
    { enabled: !!dateStr }
  );

  // Booking mutation
  const createBooking = trpc.booking.create.useMutation({
    onSuccess: () => {
      setStep(5);
    },
    onError: (err) => {
      toast.error(err.message || t("booking.error"));
    },
  });

  const effectiveTireSize = tireSize === "custom" ? tireSizeCustom : tireSize;

  // Calculate price
  const priceInfo = useMemo(() => {
    if (!serviceType || !rimType) return null;
    if (serviceType === "reifenmontage" && !tireSource) return null;
    if (serviceType === "reifenmontage" && rimType === "alufelgen" && tireSource === "eingelagert" && !sizeCategory) return null;
    return calculatePrice({
      serviceType: serviceType as "reifenmontage" | "raedermontage",
      rimType: rimType as "stahlfelgen" | "alufelgen",
      tireSource: tireSource as "eingelagert" | "extern" | undefined,
      sizeCategory: sizeCategory || undefined,
      isRunflat,
      wheelCount,
    });
  }, [serviceType, rimType, tireSource, sizeCategory, isRunflat, wheelCount]);

  // Validation
  const isStep1Valid =
    name.trim().length >= 2 &&
    phone.trim().length >= 5 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    licensePlate.trim().length >= 2;

  const isStep2Valid = (() => {
    if (!serviceType || !rimType) return false;
    if (serviceType === "reifenmontage") {
      if (!tireSource) return false;
      if (rimType === "alufelgen" && tireSource === "eingelagert" && !sizeCategory) return false;
    }
    return true;
  })();

  const isStep3Valid = hasStorage !== null && (
    hasStorage === false || // "Nein" is always valid
    (hasStorage === true && relaSearchTriggered && relaLookupQuery.data?.found === true) || // "Ja" requires Rela confirmation
    (hasStorage === true && relaSearchTriggered && relaLookupQuery.isFetched) // Or at least searched (even if not found - user can still proceed)
  );
  const isStep4Valid = !!selectedDate && !!selectedSlot;

  const handleNext = () => {
    if (step < 4) {
      setStep((s) => Math.min(s + 1, 4) as Step);
    } else if (step === 4) {
      if (!serviceType || hasStorage === null) return;
      createBooking.mutate({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        customerEmail: email.trim(),
        licensePlate: licensePlate.trim().toUpperCase(),
        serviceType: serviceType as "reifenmontage" | "raedermontage",
        hasStorage: hasStorage,
        vehicleType: vehicleType,
        tireSize: effectiveTireSize,
        rimType: rimType,
        tireSource: tireSource,
        sizeCategory: sizeCategory,
        isRunflat: isRunflat,
        wheelCount: wheelCount,
        customerRemarks: customerRemarks.trim() || undefined,
        language: lang,
        date: dateStr,
        timeSlot: selectedSlot,
      });
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((s) => Math.max(s - 1, 1) as Step);
    }
  };

  const handleReset = () => {
    setStep(1);
    setName(""); setPhone(""); setEmail(""); setLicensePlate("");
    setServiceType(""); setVehicleType(""); setTireSize(""); setTireSizeCustom("");
    setCustomerRemarks(""); setHasStorage(null);
    setSelectedDate(undefined); setSelectedSlot("");
    setRimType(""); setTireSource(""); setSizeCategory("");
    setIsRunflat(false); setWheelCount(4);
    setLookupValue(""); setLookupTriggered(false); setCustomerPrefilled(false);
    setRelaPlate(""); setRelaSearchTriggered(false); setStorageChecked(false); setDismissedUpselling(false);
  };

  // Filter only available slots (exclude lunch break)
  const availableSlots = useMemo(() => {
    if (!slotsQuery.data?.slots) return [];
    return slotsQuery.data.slots.filter((s) => s.available && !(s as any).isLunchBreak);
  }, [slotsQuery.data]);

  // Date locale based on language
  const dateLocale = DATE_LOCALES[lang] || de;

  // Storage advantages translated
  const storageAdvantages = [
    t("storage.advantage1"),
    t("storage.advantage2"),
    t("storage.advantage3"),
    t("storage.advantage4"),
    t("storage.advantage5"),
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-gradient-to-r from-card via-card to-zinc-50/80">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary text-primary-foreground shadow-sm">
                <CircleDot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Züri Garage</h1>
                <p className="text-xs text-muted-foreground">{t("booking.title")}</p>
              </div>
            </div>
            <LanguageSwitcher />
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Progress Steps */}
        {step < 5 && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              {([1, 2, 3, 4] as Step[]).map((s) => (
                <div key={s} className="flex items-center gap-2">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300 ${
                      s < step
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : s === step
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/20 shadow-md"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {s < step ? <CheckCircle2 className="h-4 w-4" /> : s}
                  </div>
                  <span className={`text-xs font-medium hidden sm:inline transition-colors ${
                    s === step ? "text-foreground" : "text-muted-foreground"
                  }`}>
                    {STEP_LABELS[s]}
                  </span>
                </div>
              ))}
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                style={{ width: `${((step - 1) / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Step 1: Contact Details */}
        {step === 1 && (
          <div className="space-y-4">
            {/* Returning customer lookup */}
            <Card className="border-blue-200 bg-blue-50/50">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Search className="h-4 w-4 text-blue-600" />
                  <p className="text-sm font-medium text-blue-800">{t("booking.returningCustomer")}</p>
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder={t("booking.licensePlatePlaceholder")}
                    value={lookupValue}
                    onChange={(e) => {
                      setLookupValue(e.target.value);
                      setLookupTriggered(false);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && handleLookup()}
                    className="h-10 bg-white"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLookup}
                    disabled={lookupValue.trim().length < 2 || returningCustomerQuery.isLoading}
                    className="h-10 px-4 bg-white"
                  >
                    {returningCustomerQuery.isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      t("booking.search")
                    )}
                  </Button>
                </div>
                {lookupTriggered && !returningCustomerQuery.isLoading && !returningCustomerQuery.data && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {t("booking.returningNotFound")}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5 text-primary" />
                  {t("booking.step1")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("booking.name")} *
                  </Label>
                  <Input
                    id="name"
                    placeholder={t("booking.namePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("booking.phone")} * <span className="text-xs text-muted-foreground ml-1">(SMS/WhatsApp)</span>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder={t("booking.phonePlaceholder")}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("booking.email")} *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("booking.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="licensePlate" className="flex items-center gap-1.5">
                    <Car className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("booking.licensePlate")} *
                  </Label>
                  <Input
                    id="licensePlate"
                    placeholder={t("booking.licensePlatePlaceholder")}
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                    className="h-11 uppercase"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 2: Service & Vehicle Details with Pricing */}
        {step === 2 && (
          <div className="space-y-4">
            {/* Service Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CircleDot className="h-5 w-5 text-primary" />
                  {t("booking.serviceType")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={serviceType}
                  onValueChange={(v) => {
                    setServiceType(v as typeof serviceType);
                    setRimType(""); setTireSource(""); setSizeCategory(""); setIsRunflat(false);
                  }}
                  className="space-y-3"
                >
                  <label
                    htmlFor="reifenmontage"
                    className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      serviceType === "reifenmontage"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/30"
                    }`}
                  >
                    <RadioGroupItem value="reifenmontage" id="reifenmontage" />
                    <div className="flex items-center gap-3 flex-1">
                      <div className="p-2.5 rounded-lg bg-primary/10">
                        <CircleDot className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">{t("booking.reifenmontage")}</p>
                        <p className="text-sm text-muted-foreground">{t("booking.reifenmontageDesc")}</p>
                        <p className="text-xs text-primary font-medium mt-1">ab CHF 25.00</p>
                      </div>
                    </div>
                  </label>

                  <label
                    htmlFor="raedermontage"
                    className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      serviceType === "raedermontage"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/30"
                    }`}
                  >
                    <RadioGroupItem value="raedermontage" id="raedermontage" />
                    <div className="flex items-center gap-3 flex-1">
                      <div className="p-2.5 rounded-lg bg-primary/10">
                        <CircleDot className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">{t("booking.raedermontage")}</p>
                        <p className="text-sm text-muted-foreground">{t("booking.raedermontageDesc")}</p>
                        <p className="text-xs text-primary font-medium mt-1">ab CHF 23.00</p>
                      </div>
                    </div>
                  </label>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Rim Type Selection */}
            {serviceType && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <CircleDot className="h-5 w-5 text-primary" />
                    {t("booking.rimType")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <RadioGroup
                    value={rimType}
                    onValueChange={(v) => { setRimType(v as typeof rimType); setSizeCategory(""); }}
                    className="space-y-3"
                  >
                    <label
                      htmlFor="stahlfelgen"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        rimType === "stahlfelgen" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="stahlfelgen" id="stahlfelgen" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.stahlfelgen")}</p>
                        <p className="text-xs text-primary font-medium mt-1">
                          {serviceType === "raedermontage"
                            ? `CHF ${PRICES_RAEDERMONTAGE.stahlfelgen.price.toFixed(2)}`
                            : `ab CHF 25.00`}
                        </p>
                      </div>
                    </label>

                    <label
                      htmlFor="alufelgen"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        rimType === "alufelgen" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="alufelgen" id="alufelgen" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.alufelgen")}</p>
                        <p className="text-xs text-primary font-medium mt-1">
                          {serviceType === "raedermontage"
                            ? `CHF ${PRICES_RAEDERMONTAGE.alufelgen.price.toFixed(2)}`
                            : `ab CHF 29.00`}
                        </p>
                      </div>
                    </label>
                  </RadioGroup>
                </CardContent>
              </Card>
            )}

            {/* Tire Source (only for Reifenmontage) */}
            {serviceType === "reifenmontage" && rimType && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Warehouse className="h-5 w-5 text-primary" />
                    {t("booking.tireSource")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <RadioGroup
                    value={tireSource}
                    onValueChange={(v) => setTireSource(v as typeof tireSource)}
                    className="space-y-3"
                  >
                    <label
                      htmlFor="source-eingelagert"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        tireSource === "eingelagert" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="eingelagert" id="source-eingelagert" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.eingelagert")}</p>
                      </div>
                    </label>

                    <label
                      htmlFor="source-extern"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        tireSource === "extern" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="extern" id="source-extern" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.extern")}</p>
                      </div>
                    </label>
                  </RadioGroup>
                </CardContent>
              </Card>
            )}

            {/* Size Category (only for Reifenmontage + Alufelgen + eingelagert) */}
            {serviceType === "reifenmontage" && rimType === "alufelgen" && tireSource === "eingelagert" && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Ruler className="h-5 w-5 text-primary" />
                    {t("booking.sizeCategory")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <RadioGroup
                    value={sizeCategory}
                    onValueChange={(v) => setSizeCategory(v as typeof sizeCategory)}
                    className="space-y-3"
                  >
                    <label
                      htmlFor="size-bis-17"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        sizeCategory === "bis_17" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="bis_17" id="size-bis-17" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.bis17")}</p>
                        <p className="text-xs text-primary font-medium mt-1">
                          CHF {PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_bis_17.price.toFixed(2)}
                          {` (Runflat +CHF ${PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_bis_17.runflat.toFixed(2)})`}
                        </p>
                      </div>
                    </label>

                    <label
                      htmlFor="size-ab-18"
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        sizeCategory === "ab_18" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value="ab_18" id="size-ab-18" />
                      <div className="flex-1">
                        <p className="font-semibold">{t("booking.ab18")}</p>
                        <p className="text-xs text-primary font-medium mt-1">
                          CHF {PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_ab_18.price.toFixed(2)}
                          {` (Runflat +CHF ${PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_ab_18.runflat.toFixed(2)})`}
                        </p>
                      </div>
                    </label>
                  </RadioGroup>
                </CardContent>
              </Card>
            )}

            {/* Runflat & Wheel Count */}
            {serviceType === "reifenmontage" && rimType && tireSource && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Info className="h-5 w-5 text-primary" />
                    {t("booking.runflat")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="runflat"
                      checked={isRunflat}
                      onCheckedChange={(checked) => setIsRunflat(checked === true)}
                    />
                    <Label htmlFor="runflat" className="text-sm cursor-pointer">
                      {t("booking.runflatExtra")}
                    </Label>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">{t("booking.wheelCount")}</Label>
                    <div className="flex gap-2">
                      {[2, 4].map((count) => (
                        <button
                          key={count}
                          onClick={() => setWheelCount(count)}
                          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${
                            wheelCount === count
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card border-border hover:border-primary/30"
                          }`}
                        >
                          {count} {t("booking.wheelCount")}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Vehicle Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Car className="h-5 w-5 text-primary" />
                  {t("booking.vehicleType")}
                  <span className="text-xs font-normal text-muted-foreground ml-1">(optional)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5">
                      <Car className="h-3.5 w-3.5 text-muted-foreground" />
                      {t("booking.vehicleType")}
                    </Label>
                    <Select value={vehicleType} onValueChange={setVehicleType}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={t("booking.selectVehicleType")} />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(VEHICLE_TYPES).map(([key, label]) => (
                          <SelectItem key={key} value={key}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5">
                      <Ruler className="h-3.5 w-3.5 text-muted-foreground" />
                      {t("booking.tireSize")}
                    </Label>
                    <Select value={tireSize} onValueChange={setTireSize}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={t("booking.tireSizeSelect")} />
                      </SelectTrigger>
                      <SelectContent>
                        {COMMON_TIRE_SIZES.map((size) => (
                          <SelectItem key={size} value={size}>{size}</SelectItem>
                        ))}
                        <SelectItem value="custom">{t("booking.tireSizeCustom")}</SelectItem>
                        <SelectItem value="unknown">?</SelectItem>
                      </SelectContent>
                    </Select>
                    {tireSize === "custom" && (
                      <Input
                        placeholder="z.B. 225/45 R17"
                        value={tireSizeCustom}
                        onChange={(e) => setTireSizeCustom(e.target.value)}
                        className="h-11 mt-2"
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("booking.remarks")}
                  </Label>
                  <Textarea
                    placeholder={t("booking.remarksPlaceholder")}
                    value={customerRemarks}
                    onChange={(e) => setCustomerRemarks(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Price Summary */}
            {priceInfo && (
              <Card className="border-emerald-200 bg-emerald-50/50">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center gap-2 mb-3">
                    <SwissFranc className="h-5 w-5 text-emerald-700" />
                    <p className="font-semibold text-emerald-800">{t("booking.priceEstimate")}</p>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-emerald-700">{priceInfo.label}</span>
                      <span className="font-medium">CHF {priceInfo.pricePerUnit.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{wheelCount}x</span>
                      <span>CHF {(priceInfo.pricePerUnit * wheelCount).toFixed(2)}</span>
                    </div>
                    {priceInfo.runflatExtra > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("booking.runflatExtra")}</span>
                        <span>+ CHF {priceInfo.runflatExtra.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t pt-1.5 mt-1.5 flex justify-between font-bold text-emerald-900">
                      <span>{t("booking.totalPrice")}</span>
                      <span>CHF {priceInfo.totalPrice.toFixed(2)}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2">
                    {t("booking.priceNote")} {t("booking.priceSource")}:{" "}
                    <a href="https://www.zurigarage.info/unsere-preise/" target="_blank" rel="noopener" className="underline">
                      zurigarage.info/unsere-preise
                    </a>
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Step 3: Storage */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Warehouse className="h-5 w-5 text-primary" />
                {t("booking.step3")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">{t("booking.storageQuestion")}</p>

              {/* Automatische Erkennung */}
              {storageCheckQuery.data?.hasStorage && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-emerald-800 text-sm">{t("booking.storageDetected")}</p>
                    <p className="text-xs text-emerald-700">
                      {t("booking.storageDetectedDesc")} {licensePlate.toUpperCase()} {t("booking.storageFound")}.
                    </p>
                  </div>
                </div>
              )}
              <RadioGroup
                value={hasStorage === null ? "" : hasStorage ? "yes" : "no"}
                onValueChange={(v) => {
                  setHasStorage(v === "yes");
                  // Reset date selection when storage preference changes (72h rule may apply)
                  setSelectedDate(undefined);
                  setSelectedSlot("");
                  if (v === "no") {
                    setRelaSearchTriggered(false);
                  }
                }}
                className="space-y-3"
              >
                <label
                  htmlFor="storage-yes"
                  className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    hasStorage === true ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                  }`}
                >
                  <RadioGroupItem value="yes" id="storage-yes" />
                  <div>
                    <p className="font-semibold">{t("booking.storageYes")}</p>
                    <p className="text-sm text-muted-foreground">{t("booking.storageYesDesc")}</p>
                    <p className="text-xs text-primary font-medium mt-1">
                      CHF {PRICES_EXTRAS.einlagerung.price.toFixed(2)} {t("booking.storagePerPiece")}
                    </p>
                  </div>
                </label>

                <label
                  htmlFor="storage-no"
                  className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    hasStorage === false ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                  }`}
                >
                  <RadioGroupItem value="no" id="storage-no" />
                  <div>
                    <p className="font-semibold">{t("booking.storageNo")}</p>
                    <p className="text-sm text-muted-foreground">{t("booking.storageNoDesc")}</p>
                  </div>
                </label>
              </RadioGroup>

              {/* Rela Live-Pr\u00fcfung: Kontrollschild eingeben wenn \"Ja, eingelagert\" */}
              {hasStorage === true && (
                <div className="mt-6 space-y-4">
                  <div className="p-4 rounded-xl border-2 border-primary/20 bg-primary/5">
                    <p className="text-sm font-medium mb-3">{t("booking.relaEnterPlate")}</p>
                    <div className="flex gap-2">
                      <Input
                        value={relaPlate}
                        onChange={(e) => {
                          setRelaPlate(e.target.value.toUpperCase());
                          setRelaSearchTriggered(false);
                        }}
                        placeholder={t("booking.relaPlaceholder")}
                        className="flex-1 font-mono text-lg tracking-wider"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && relaPlate.trim().length >= 4) {
                            setRelaSearchTriggered(true);
                          }
                        }}
                      />
                      <Button
                        onClick={() => setRelaSearchTriggered(true)}
                        disabled={relaPlate.trim().length < 4 || relaLookupQuery.isFetching}
                        className="px-6"
                      >
                        {relaLookupQuery.isFetching ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="h-4 w-4 mr-2" />
                        )}
                        {!relaLookupQuery.isFetching && t("booking.relaCheck")}
                      </Button>
                    </div>
                  </div>

                  {/* Searching indicator */}
                  {relaLookupQuery.isFetching && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-50 border border-blue-200">
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      <p className="text-sm text-blue-700">{t("booking.relaSearching")}</p>
                    </div>
                  )}

                  {/* Found - show tire details */}
                  {relaSearchTriggered && relaLookupQuery.data?.found && !relaLookupQuery.isFetching && (
                    <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 space-y-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        <p className="font-bold text-emerald-800">{t("booking.relaFound")}</p>
                      </div>
                      <p className="text-sm text-emerald-700">{t("booking.relaFoundDesc")}</p>
                      
                      {relaLookupQuery.data.wheelSets.map((ws: any, idx: number) => (
                        <div key={idx} className="bg-white rounded-lg p-4 border border-emerald-100 space-y-2">
                          <div className="flex items-center gap-2 mb-2">
                            <CircleDot className="h-4 w-4 text-emerald-600" />
                            <p className="font-semibold text-sm">
                              {ws.reifenpass || `Radsatz ${idx + 1}`}
                            </p>
                            {ws.licensePlate && (
                              <Badge variant="outline" className="text-xs">{ws.licensePlate}</Badge>
                            )}
                          </div>
                          
                          {/* Tire details grid */}
                          {ws.tires && ws.tires.length > 0 && (
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              {ws.tires[0]?.brand && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaBrand")}</span>
                                  <span className="font-medium">{ws.tires[0].brand}</span>
                                </div>
                              )}
                              {ws.tires[0]?.profile && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaProfile")}</span>
                                  <span className="font-medium">{ws.tires[0].profile}</span>
                                </div>
                              )}
                              {ws.tires[0]?.dimension && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaDimension")}</span>
                                  <span className="font-medium">{ws.tires[0].dimension}</span>
                                </div>
                              )}
                              {ws.tires[0]?.treadDepth && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaTreadDepth")}</span>
                                  <span className="font-medium">{ws.tires[0].treadDepth}</span>
                                </div>
                              )}
                              {ws.rimType && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaRimType")}</span>
                                  <span className="font-medium">{ws.rimType}</span>
                                </div>
                              )}
                              {ws.tires[0]?.dot && (
                                <div className="flex justify-between p-2 bg-gray-50 rounded">
                                  <span className="text-muted-foreground">{t("booking.relaDot")}</span>
                                  <span className="font-medium">{ws.tires[0].dot}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Vehicle info */}
                          {ws.vehicle && (
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                              <Car className="h-3 w-3" />
                              {ws.vehicle}
                            </div>
                          )}
                          {ws.storedDate && (
                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                              <Warehouse className="h-3 w-3" />
                              {t("booking.relaStoredSince")}: {ws.storedDate}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Not found */}
                  {relaSearchTriggered && relaLookupQuery.isFetched && !relaLookupQuery.data?.found && !relaLookupQuery.isFetching && (
                    <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-200">
                      <div className="flex items-center gap-2 mb-1">
                        <Info className="h-5 w-5 text-amber-600" />
                        <p className="font-semibold text-amber-800">{t("booking.relaNotFound")}</p>
                      </div>
                      <p className="text-sm text-amber-700">{t("booking.relaNotFoundDesc")}</p>
                      {relaLookupQuery.data?.error && (
                        <p className="text-xs text-amber-600 mt-1">{relaLookupQuery.data.error}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Upselling */}
              {hasStorage === false && !dismissedUpselling && (
                <div className="mt-6 rounded-xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-amber-100 shrink-0">
                      <Sparkles className="h-5 w-5 text-amber-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-amber-900 text-base">{t("booking.upselling.title")}</h3>
                      <p className="text-sm text-amber-800 mt-1">{t("booking.upselling.desc")}</p>
                    </div>
                  </div>

                  <div className="bg-white/70 rounded-lg p-4 space-y-2.5">
                    <div className="flex items-center gap-2 mb-3">
                      <ThumbsUp className="h-4 w-4 text-amber-600" />
                      <p className="font-semibold text-amber-900 text-sm">{t("booking.upselling.advantages")}</p>
                    </div>
                    {storageAdvantages.map((vorteil, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Shield className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <span className="text-sm text-amber-800">{vorteil}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between bg-white/70 rounded-lg p-4">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-amber-600" />
                      <div>
                        <p className="font-bold text-amber-900">{t("booking.upselling.storageLabel")}</p>
                        <p className="text-xs text-amber-700">{t("booking.storagePerPiece")}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-amber-900">CHF {PRICES_EXTRAS.einlagerung.price.toFixed(2)}</p>
                    </div>
                  </div>

                  {/* Möchten Sie einlagern? CTA */}
                  <div className="bg-white rounded-xl p-4 border border-amber-200 space-y-3">
                    <p className="font-bold text-amber-900 text-center">{t("booking.upselling.question")}</p>
                    <div className="flex gap-3">
                      <Button
                        onClick={() => setHasStorage(true)}
                        className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 rounded-xl shadow-md hover:shadow-lg transition-all"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        {t("booking.upselling.yes")}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setDismissedUpselling(true)}
                        className="flex-1 border-amber-300 text-amber-700 hover:bg-amber-50 py-3 rounded-xl"
                      >
                        {t("booking.upselling.no")}
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-amber-700">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <p>{t("booking.upselling.cta")}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 4: Date & Time */}
        {step === 4 && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarDays className="h-5 w-5 text-primary" />
                  {t("booking.selectDate")}
                </CardTitle>
              </CardHeader>
              <CardContent>

                {hasStorage && earliestStorageDate && (
                  <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2">
                    <Info className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-amber-800 text-sm">{t("booking.storageLeadTimeNotice")}</p>
                      <p className="text-xs text-amber-700 mt-1">
                        {t("booking.storageEarliestDate")} <span className="font-bold">{new Date(earliestStorageDate + "T00:00:00").toLocaleDateString(lang === "fr" ? "fr-CH" : lang === "en" ? "en-GB" : "de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex justify-center">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      setSelectedDate(date ?? undefined);
                      setSelectedSlot("");
                    }}
                    disabled={disabledDays}
                    fromDate={new Date()}
                    locale={dateLocale}
                    weekStartsOn={1}
                    className="rounded-lg"
                  />
                </div>
                {selectedDate && (
                  <div className="mt-3 text-center">
                    <Badge variant="outline" className="text-sm">
                      {selectedDate.toLocaleDateString(lang === "fr" ? "fr-CH" : lang === "en" ? "en-GB" : "de-CH", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Time Slots */}
            {selectedDate && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Clock className="h-5 w-5 text-primary" />
                    {t("booking.selectTime")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {slotsQuery.isLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : slotsQuery.data && !slotsQuery.data.available ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <CalendarDays className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="font-medium">{slotsQuery.data.reason}</p>
                      <p className="text-sm mt-1">{t("booking.selectOtherDate")}</p>
                    </div>
                  ) : slotsQuery.isError ? (
                    <div className="text-center py-6 text-destructive">
                      <CalendarDays className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="font-medium">{t("booking.error")}</p>
                      <Button variant="outline" size="sm" className="mt-3" onClick={() => slotsQuery.refetch()}>
                        {t("booking.retry")}
                      </Button>
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="font-medium">{t("booking.noSlots")}</p>
                      <p className="text-sm mt-1">{t("booking.selectOtherDate")}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.time}
                          onClick={() => setSelectedSlot(slot.time)}
                          className={`p-3 rounded-lg text-sm font-medium transition-all border ${
                            selectedSlot === slot.time
                              ? "bg-primary text-primary-foreground border-primary shadow-md"
                              : "bg-card hover:bg-accent border-border hover:border-primary/30"
                          }`}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Step 5: Confirmation */}
        {step === 5 && (
          <Card className="border-emerald-200 shadow-lg shadow-emerald-100/50">
            <CardContent className="pt-10 pb-10">
              <div className="text-center space-y-5">
                <div className="inline-flex p-5 rounded-full bg-gradient-to-br from-emerald-100 to-emerald-50 ring-4 ring-emerald-100/50">
                  <CheckCircle2 className="h-12 w-12 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">{t("booking.summary.booked")}</h2>
                  <p className="text-muted-foreground mt-1">
                    {t("booking.summary.thanks", { name })}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-xl p-4 text-sm space-y-2 max-w-sm mx-auto text-left">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("booking.summary.service")}:</span>
                    <span className="font-medium">
                      {serviceType ? SERVICE_TYPES[serviceType as keyof typeof SERVICE_TYPES] : ""}
                    </span>
                  </div>
                  {rimType && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("booking.rimType")}:</span>
                      <span className="font-medium">
                        {RIM_TYPES[rimType as keyof typeof RIM_TYPES]}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("booking.summary.date")}:</span>
                    <span className="font-medium">
                      {selectedDate?.toLocaleDateString(lang === "fr" ? "fr-CH" : lang === "en" ? "en-GB" : "de-CH", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("booking.summary.time")}:</span>
                    <span className="font-medium">{selectedSlot}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("booking.licensePlate")}:</span>
                    <span className="font-medium">{licensePlate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("booking.step3")}:</span>
                    <span className="font-medium">{hasStorage ? t("booking.summary.yes") : t("booking.summary.no")}</span>
                  </div>
                  {priceInfo && (
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="text-muted-foreground font-medium">{t("booking.totalPrice")}:</span>
                      <span className="font-bold text-primary">CHF {priceInfo.totalPrice.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 max-w-sm mx-auto">
                  <div className="flex items-center gap-2 text-blue-700 text-sm">
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    <p>{t("booking.summary.notification")}</p>
                  </div>
                </div>

                <Button onClick={handleReset} variant="outline" className="mt-4">
                  {t("booking.summary.newBooking")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation Buttons */}
        {step < 5 && (
          <div className="flex items-center justify-between mt-8">
            <Button variant="outline" onClick={handleBack} disabled={step === 1} className="rounded-lg">
              <ChevronLeft className="h-4 w-4 mr-1" />
              {t("booking.back")}
            </Button>
            <Button
              onClick={handleNext}
              disabled={
                (step === 1 && !isStep1Valid) ||
                (step === 2 && !isStep2Valid) ||
                (step === 3 && !isStep3Valid) ||
                (step === 4 && !isStep4Valid) ||
                createBooking.isPending
              }
              className={`rounded-lg shadow-sm hover:shadow transition-all ${
                step === 4 ? "px-8 bg-emerald-700 hover:bg-emerald-800 text-white" : ""
              }`}
            >
              {createBooking.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : null}
              {step === 4 ? t("booking.bookNow") : t("booking.next")}
              {step < 4 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
