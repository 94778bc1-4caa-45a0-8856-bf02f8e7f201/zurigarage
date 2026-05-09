import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Landmark, Plus, Pencil, Trash2, Star, Info, ExternalLink } from "lucide-react";
import { toast } from "sonner";

const BANK_PRESETS = [
  { bank: "ZKB", name: "Zürcher Kantonalbank", bic: "ZHSZCHZZXXX", info: "ba.zkbInfo" },
  { bank: "PostFinance", name: "PostFinance", bic: "POFICHBEXXX", info: "ba.pfInfo" },
  { bank: "UBS", name: "UBS", bic: "UBSWCHZH80A", info: "ba.ubsInfo" },
  { bank: "CS", name: "Credit Suisse / UBS", bic: "CRESCHZZ80A", info: "" },
  { bank: "Raiffeisen", name: "Raiffeisen", bic: "RAIFCH22XXX", info: "" },
  { bank: "Andere", name: "ba.otherBank", bic: "", info: "" },
];

const ACCOUNT_TYPES = [
  { value: "geschaeft", label: "ba.typeBusiness" },
  { value: "lohn", label: "ba.typeSalary" },
  { value: "mietkonto", label: "ba.typeRent" },
  { value: "sparkonto", label: "ba.typeSavings" },
  { value: "andere", label: "ba.typeOther" },
];

const INTEGRATION_TYPES = [
  { value: "manual", label: "ba.intManual" },
  { value: "ebics", label: "ba.intEbics" },
  { value: "blink", label: "ba.intBlink" },
];

function formatIBAN(iban: string): string {
  const clean = iban.replace(/\s/g, "");
  return clean.replace(/(.{4})/g, "$1 ").trim();
}

export default function BankAccounts() {
  const { t } = useI18n();
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [infoBank, setInfoBank] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formBank, setFormBank] = useState("");
  const [formIban, setFormIban] = useState("");
  const [formQrIban, setFormQrIban] = useState("");
  const [formBic, setFormBic] = useState("");
  const [formHolder, setFormHolder] = useState("");
  const [formType, setFormType] = useState("geschaeft");
  const [formDefault, setFormDefault] = useState(false);
  const [formIntegration, setFormIntegration] = useState("manual");

  const accounts = trpc.securityHub.listBankAccounts.useQuery();
  const utils = trpc.useUtils();

  const createMut = trpc.securityHub.createBankAccount.useMutation({
    onSuccess: () => {
      toast.success(t("ba.toastCreated"));
      setShowCreate(false);
      resetForm();
      utils.securityHub.listBankAccounts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.securityHub.updateBankAccount.useMutation({
    onSuccess: () => {
      toast.success(t("ba.toastUpdated"));
      setEditId(null);
      resetForm();
      utils.securityHub.listBankAccounts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.securityHub.deleteBankAccount.useMutation({
    onSuccess: () => {
      toast.success(t("ba.toastDeleted"));
      setDeleteConfirm(null);
      utils.securityHub.listBankAccounts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  function resetForm() {
    setFormName(""); setFormBank(""); setFormIban(""); setFormQrIban("");
    setFormBic(""); setFormHolder(""); setFormType("geschaeft");
    setFormDefault(false); setFormIntegration("manual");
  }

  function openEdit(acc: NonNullable<typeof accounts.data>[0]) {
    setFormName(acc.name);
    setFormBank(acc.bank);
    setFormIban(acc.iban);
    setFormQrIban(acc.qrIban || "");
    setFormBic(acc.bic || "");
    setFormHolder(acc.accountHolder);
    setFormType(acc.accountType || "geschaeft");
    setFormDefault(acc.isDefault);
    setFormIntegration(acc.integrationType || "manual");
    setEditId(acc.id);
  }

  function selectBankPreset(bankKey: string) {
    const preset = BANK_PRESETS.find(b => b.bank === bankKey);
    if (preset) {
      setFormBank(preset.bank);
      setFormBic(preset.bic);
      if (!formName) setFormName(`${preset.name.startsWith("ba.") ? t(preset.name as any) : preset.name} ${t("ba.defaultBusinessName")}`);
    }
  }

  const bankInfo = BANK_PRESETS.find(b => b.bank === infoBank);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Landmark className="h-6 w-6 text-emerald-600" />
            {t("ba.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("ba.subtitle")}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreate(true); }}>
          <Plus className="h-4 w-4 mr-1" /> {t("ba.addAccount")}
        </Button>
      </div>

      {/* Bank Integration Info Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="border-blue-200 dark:border-blue-800 cursor-pointer hover:shadow-md transition-shadow" onClick={() => setInfoBank("ZKB")}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-blue-700 dark:text-blue-400">{t("ba.zkbName")}</div>
                <div className="text-sm text-muted-foreground mt-1">{t("ba.zkbSubtitle")}</div>
              </div>
              <Info className="h-5 w-5 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-200 dark:border-yellow-800 cursor-pointer hover:shadow-md transition-shadow" onClick={() => setInfoBank("PostFinance")}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-yellow-700 dark:text-yellow-400">{t("ba.pfName")}</div>
                <div className="text-sm text-muted-foreground mt-1">{t("ba.pfSubtitle")}</div>
              </div>
              <Info className="h-5 w-5 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bank Accounts List */}
      {accounts.data?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Landmark className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>{t("ba.noAccounts")}</p>
            <p className="text-sm mt-1">{t("ba.addFirstAccount")}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {accounts.data?.map((acc) => (
          <Card key={acc.id} className={acc.isDefault ? "border-emerald-300 dark:border-emerald-700" : ""}>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{acc.name}</span>
                    {acc.isDefault && (
                      <Badge variant="default" className="text-xs bg-emerald-600">
                        <Star className="h-3 w-3 mr-0.5" /> {t("ba.badgeDefault")}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-xs">{acc.bank}</Badge>
                    {!acc.isActive && <Badge variant="destructive" className="text-xs">{t("ba.badgeInactive")}</Badge>}
                  </div>
                  <div className="font-mono text-sm text-muted-foreground">{formatIBAN(acc.iban)}</div>
                  {acc.qrIban && (
                    <div className="text-xs text-muted-foreground">{t("ba.qrIbanLabel")} {formatIBAN(acc.qrIban)}</div>
                  )}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                    <span>{acc.accountHolder}</span>
                    <span>{ACCOUNT_TYPES.find(t => t.value === acc.accountType) ? t(ACCOUNT_TYPES.find(t => t.value === acc.accountType)!.label as any) : acc.accountType}</span>
                    <span>{INTEGRATION_TYPES.find(t => t.value === acc.integrationType) ? t(INTEGRATION_TYPES.find(t => t.value === acc.integrationType)!.label as any) : acc.integrationType}</span>
                    {acc.bic && <span>{t("ba.bicLabel")} {acc.bic}</span>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(acc)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700" onClick={() => setDeleteConfirm(acc.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={showCreate || editId !== null} onOpenChange={() => { setShowCreate(false); setEditId(null); resetForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? t("ba.editTitle") : t("ba.createTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto">
            {/* Bank Preset */}
            {!editId && (
              <div>
                <Label>{t("ba.selectBank")}</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {BANK_PRESETS.map(b => (
                    <Button
                      key={b.bank}
                      variant={formBank === b.bank ? "default" : "outline"}
                      size="sm"
                      onClick={() => selectBankPreset(b.bank)}
                    >
                      {b.name.startsWith("ba.") ? t(b.name as any) : b.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("ba.accountName")}</Label>
                <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder={t("ba.accountNamePlaceholder")} />
              </div>
              <div>
                <Label>{t("ba.bankLabel")}</Label>
                <Input value={formBank} onChange={e => setFormBank(e.target.value)} placeholder={t("ba.bankPlaceholder")} />
              </div>
            </div>

            <div>
              <Label>{t("ba.ibanLabel")}</Label>
              <Input value={formIban} onChange={e => setFormIban(e.target.value)} placeholder="CH93 0070 0110 0009 5630 6" className="font-mono" />
            </div>

            <div>
              <Label>{t("ba.qrIbanInputLabel")}</Label>
              <Input value={formQrIban} onChange={e => setFormQrIban(e.target.value)} placeholder="CH44 3199 9123 0008 8901 2" className="font-mono" />
              <p className="text-xs text-muted-foreground mt-0.5">{t("ba.qrIbanHint")}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("ba.bicInputLabel")}</Label>
                <Input value={formBic} onChange={e => setFormBic(e.target.value)} placeholder="ZHSZCHZZXXX" className="font-mono" />
              </div>
              <div>
                <Label>{t("ba.holderLabel")}</Label>
                <Input value={formHolder} onChange={e => setFormHolder(e.target.value)} placeholder={t("ba.holderPlaceholder")} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("ba.typeLabel")}</Label>
                <Select value={formType} onValueChange={setFormType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{t(type.label as any)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("ba.integrationLabel")}</Label>
                <Select value={formIntegration} onValueChange={setFormIntegration}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INTEGRATION_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{t(type.label as any)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={formDefault} onCheckedChange={setFormDefault} />
              <Label>{t("ba.defaultAccountLabel")}</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowCreate(false); setEditId(null); resetForm(); }}>{t("ba.cancel")}</Button>
            <Button
              disabled={!formName || !formBank || !formIban || !formHolder || createMut.isPending || updateMut.isPending}
              onClick={() => {
                const data = {
                  name: formName,
                  bank: formBank,
                  iban: formIban,
                  qrIban: formQrIban || undefined,
                  bic: formBic || undefined,
                  accountHolder: formHolder,
                  accountType: formType,
                  isDefault: formDefault,
                  integrationType: formIntegration,
                };
                if (editId) {
                  updateMut.mutate({ id: editId, ...data });
                } else {
                  createMut.mutate(data);
                }
              }}
            >
              {editId ? t("ba.save") : t("ba.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("ba.deleteConfirmTitle")}</DialogTitle>
            <DialogDescription>
              {t("ba.deleteConfirmDesc")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>{t("ba.cancel")}</Button>
            <Button variant="destructive" disabled={deleteMut.isPending} onClick={() => {
              if (deleteConfirm) deleteMut.mutate({ id: deleteConfirm });
            }}>
              {t("ba.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bank Info Dialog */}
      <Dialog open={infoBank !== null} onOpenChange={() => setInfoBank(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{bankInfo?.name} {t("ba.connectionTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {infoBank === "ZKB" && (
              <>
                <Card className="bg-blue-50/50 dark:bg-blue-950/20">
                  <CardContent className="pt-4 pb-3 px-4 space-y-3">
                    <h3 className="font-semibold">{t("ba.zkbEbicsTitle")}</h3>
                    <p className="text-sm"><span dangerouslySetInnerHTML={{ __html: t("ba.zkbEbicsDesc") }} /></p>
                    <div className="text-sm space-y-2">
                      <p className="font-medium">{t("ba.reqTitle")}</p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>{t("ba.zkbReq1")}</li>
                        <li>{t("ba.zkbReq2")}</li>
                        <li>{t("ba.zkbReq3")}</li>
                        <li>{t("ba.zkbReq4")}</li>
                      </ul>
                      <p className="font-medium mt-3">{t("ba.supportedFormats")}</p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li dangerouslySetInnerHTML={{ __html: t("ba.formatPain") }} />
                        <li dangerouslySetInnerHTML={{ __html: t("ba.formatCamt053") }} />
                        <li dangerouslySetInnerHTML={{ __html: t("ba.formatCamt054") }} />
                      </ul>
                    </div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => window.open("https://www.zkb.ch/de/unternehmen/digitales-banking/software-anbindungen.html", "_blank")}>
                      <ExternalLink className="h-3 w-3 mr-1" /> {t("ba.openZkbInfo")}
                    </Button>
                  </CardContent>
                </Card>
              </>
            )}
            {infoBank === "PostFinance" && (
              <>
                <Card className="bg-yellow-50/50 dark:bg-yellow-950/20">
                  <CardContent className="pt-4 pb-3 px-4 space-y-3">
                    <h3 className="font-semibold">{t("ba.pfConnTitle")}</h3>
                    <p className="text-sm">{t("ba.pfConnDesc")}</p>
                    <div className="text-sm space-y-3">
                      <div>
                        <p className="font-medium">{t("ba.pfOpt1")}</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>{t("ba.pfOpt1Desc1")}</li>
                          <li>{t("ba.pfOpt1Desc2")}</li>
                          <li>{t("ba.pfOpt1Desc3")}</li>
                        </ul>
                      </div>
                      <div>
                        <p className="font-medium">{t("ba.pfOpt2")}</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>{t("ba.pfOpt2Desc1")}</li>
                          <li>{t("ba.pfOpt2Desc2")}</li>
                          <li>{t("ba.pfOpt2Desc3")}</li>
                          <li>{t("ba.pfOpt2Desc4")}</li>
                          <li>{t("ba.pfOpt2Desc5")}</li>
                        </ul>
                      </div>
                      <p className="font-medium mt-2">{t("ba.reqTitle")}</p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>{t("ba.pfReq1")}</li>
                        <li>{t("ba.pfReq2")}</li>
                        <li>{t("ba.pfReq3")}</li>
                      </ul>
                    </div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => window.open("https://www.postfinance.ch/de/unternehmen/produkte/zahlungsverkehr.html", "_blank")}>
                      <ExternalLink className="h-3 w-3 mr-1" /> {t("ba.openPfInfo")}
                    </Button>
                  </CardContent>
                </Card>
              </>
            )}
            <Card className="bg-muted/50">
              <CardContent className="pt-3 pb-2 px-4">
                <p className="text-sm text-muted-foreground">
                  <span dangerouslySetInnerHTML={{ __html: t("ba.noteLabel") }} />
                </p>
              </CardContent>
            </Card>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInfoBank(null)}>{t("ba.close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
