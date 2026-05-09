import { useState, useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Upload, Search, ArrowDownCircle, ArrowUpCircle, CheckCircle2, XCircle,
  Link2, FileText, RefreshCw, Eye, Ban, Loader2
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function BankImport() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("transactions");
  const [selectedBankId, setSelectedBankId] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [matchFilter, setMatchFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importBankId, setImportBankId] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [matchSuggestions, setMatchSuggestions] = useState<any[]>([]);
  const [isMatching, setIsMatching] = useState(false);

  // Queries
  const bankAccountsQuery = trpc.securityHub.listBankAccounts.useQuery();
  const bankAccounts = bankAccountsQuery.data || [];

  const transactionsQuery = trpc.bank.listTransactions.useQuery({
    bankAccountId: selectedBankId !== "all" ? parseInt(selectedBankId) : undefined,
    matchStatus: matchFilter !== "all" ? matchFilter : undefined,
    search: searchTerm || undefined,
    limit: 50,
    offset: page * 50,
  });

  const importLogsQuery = trpc.bank.listImportLogs.useQuery({
    bankAccountId: selectedBankId !== "all" ? parseInt(selectedBankId) : undefined,
  });

  // Mutations
  const importMutation = trpc.bank.importStatement.useMutation();
  const previewMutation = trpc.bank.previewImport.useMutation();
  const runMatchingMutation = trpc.bank.runMatching.useMutation();
  const applyMatchMutation = trpc.bank.applyMatch.useMutation();
  const ignoreMutation = trpc.bank.ignoreTransaction.useMutation();

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  }, []);

  const handlePreview = useCallback(async () => {
    if (!selectedFile) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      try {
        const result = await previewMutation.mutateAsync({
          fileName: selectedFile.name,
          fileContent: btoa(unescape(encodeURIComponent(content))),
        });
        setPreviewData(result);
        setPreviewDialogOpen(true);
      } catch (err: any) {
        toast.error(`${t("bi.previewFailed")}: ${err.message}`);
      }
    };
    reader.readAsText(selectedFile);
  }, [selectedFile, previewMutation, t]);

  const handleImport = useCallback(async () => {
    if (!selectedFile || !importBankId) {
      toast.error(t("bi.selectFileAndAccount"));
      return;
    }
    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      try {
        const result = await importMutation.mutateAsync({
          bankAccountId: parseInt(importBankId),
          fileName: selectedFile.name,
          fileContent: btoa(unescape(encodeURIComponent(content))),
        });
        toast.success(`${t("bi.importSuccess")}: ${result.imported} ${t("bi.transactionsImported")}, ${result.duplicates} ${t("bi.duplicatesSkipped")}`);
        setImportDialogOpen(false);
        setSelectedFile(null);
        transactionsQuery.refetch();
        importLogsQuery.refetch();
      } catch (err: any) {
        toast.error(`${t("bi.importFailed")}: ${err.message}`);
      } finally {
        setIsImporting(false);
      }
    };
    reader.readAsText(selectedFile);
  }, [selectedFile, importBankId, importMutation, transactionsQuery, importLogsQuery, t]);

  const handleRunMatching = useCallback(async () => {
    setIsMatching(true);
    try {
      const result = await runMatchingMutation.mutateAsync({
        bankAccountId: selectedBankId !== "all" ? parseInt(selectedBankId) : undefined,
      });
      setMatchSuggestions(result.suggestions);
      setMatchDialogOpen(true);
      toast.success(`${result.count} ${t("bi.matchSuggestionsFound")}`);
    } catch (err: any) {
      toast.error(`${t("bi.matchingFailed")}: ${err.message}`);
    } finally {
      setIsMatching(false);
    }
  }, [selectedBankId, runMatchingMutation, t]);

  const handleApplyMatch = useCallback(async (suggestion: any) => {
    try {
      await applyMatchMutation.mutateAsync({
        transactionId: suggestion.transactionId,
        invoiceId: suggestion.invoiceId,
        matchedAmount: suggestion.matchedAmount,
        matchType: suggestion.matchType,
        confidence: suggestion.confidence,
      });
      setMatchSuggestions(prev => prev.filter(s => s.transactionId !== suggestion.transactionId));
      toast.success(`${t("bi.transaction")} ${suggestion.invoiceNumber} ${t("bi.matched")}`);
      transactionsQuery.refetch();
    } catch (err: any) {
      toast.error(`${t("bi.matchFailed")}: ${err.message}`);
    }
  }, [applyMatchMutation, transactionsQuery, t]);

  const handleIgnore = useCallback(async (txnId: number) => {
    try {
      await ignoreMutation.mutateAsync({ id: txnId });
      toast.success(t("bi.transactionIgnored"));
      transactionsQuery.refetch();
    } catch (err: any) {
      toast.error(`${t("bi.error")}: ${err.message}`);
    }
  }, [ignoreMutation, transactionsQuery, t]);

  const transactions = transactionsQuery.data?.transactions || [];
  const totalCount = transactionsQuery.data?.total || 0;
  const importLogs = importLogsQuery.data || [];

  const formatCHF = (amount: string | number) => {
    const num = typeof amount === "string" ? parseFloat(amount) : amount;
    return new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(num);
  };

  const formatRappen = (rappen: number) => {
    return new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(rappen / 100);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("bi.bankTransactions")}</h1>
          <p className="text-muted-foreground">{t("bi.importAndMatch")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRunMatching} disabled={isMatching}>
            {isMatching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Link2 className="h-4 w-4 mr-2" />}
            {t("bi.autoMatch")}
          </Button>
          <Button onClick={() => setImportDialogOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            {t("bi.importStatement")}
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="transactions">{t("bi.transactions")}</TabsTrigger>
          <TabsTrigger value="imports">{t("bi.importHistory")}</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="space-y-4">
          {/* Filters */}
          <div className="flex gap-3 flex-wrap">
            <Select value={selectedBankId} onValueChange={v => { setSelectedBankId(v); setPage(0); }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder={t("bi.allAccounts")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("bi.allAccounts")}</SelectItem>
                {bankAccounts.map((ba: any) => (
                  <SelectItem key={ba.id} value={String(ba.id)}>{ba.bankName} - {ba.accountName}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={matchFilter} onValueChange={v => { setMatchFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t("bi.status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("bi.allStatuses")}</SelectItem>
                <SelectItem value="unmatched">{t("bi.unmatched")}</SelectItem>
                <SelectItem value="auto_matched">{t("bi.autoMatched")}</SelectItem>
                <SelectItem value="manual_matched">{t("bi.manualMatched")}</SelectItem>
                <SelectItem value="ignored">{t("bi.ignored")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("bi.searchPlaceholder")}
                value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setPage(0); }}
                className="pl-10"
              />
            </div>
          </div>

          {/* Transaction Table */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="text-left p-3">{t("bi.date")}</th>
                      <th className="text-left p-3">{t("bi.counterparty")}</th>
                      <th className="text-left p-3">{t("bi.reference")}</th>
                      <th className="text-right p-3">{t("bi.amount")}</th>
                      <th className="text-center p-3">{t("bi.status")}</th>
                      <th className="text-right p-3">{t("bi.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactionsQuery.isLoading ? (
                      <tr><td colSpan={6} className="text-center p-8 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></td></tr>
                    ) : transactions.length === 0 ? (
                      <tr><td colSpan={6} className="text-center p-8 text-muted-foreground">{t("bi.noTransactions")}</td></tr>
                    ) : transactions.map((txn: any) => (
                      <tr key={txn.id} className="border-b hover:bg-muted/30">
                        <td className="p-3 whitespace-nowrap">{txn.bookingDate}</td>
                        <td className="p-3 max-w-[200px] truncate">{txn.counterpartyName || "-"}</td>
                        <td className="p-3 max-w-[150px] truncate text-muted-foreground text-xs font-mono">
                          {txn.paymentReference || txn.remittanceInfo?.substring(0, 30) || "-"}
                        </td>
                        <td className={`p-3 text-right font-mono whitespace-nowrap ${txn.creditDebit === "credit" ? "text-green-600" : "text-red-600"}`}>
                          {txn.creditDebit === "credit" ? (
                            <span className="flex items-center justify-end gap-1">
                              <ArrowDownCircle className="h-3.5 w-3.5" />
                              +{formatCHF(txn.amount)}
                            </span>
                          ) : (
                            <span className="flex items-center justify-end gap-1">
                              <ArrowUpCircle className="h-3.5 w-3.5" />
                              {formatCHF(txn.amount)}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {txn.matchStatus === "unmatched" && <Badge variant="outline" className="text-orange-600 border-orange-300">{t("bi.open")}</Badge>}
                          {txn.matchStatus === "auto_matched" && <Badge className="bg-green-100 text-green-700">{t("bi.auto")}</Badge>}
                          {txn.matchStatus === "manual_matched" && <Badge className="bg-blue-100 text-blue-700">{t("bi.manual")}</Badge>}
                          {txn.matchStatus === "ignored" && <Badge variant="secondary">{t("bi.ignored")}</Badge>}
                        </td>
                        <td className="p-3 text-right">
                          {txn.matchStatus === "unmatched" && (
                            <Button size="sm" variant="ghost" onClick={() => handleIgnore(txn.id)} title={t("bi.ignore")}>
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Pagination */}
              {totalCount > 50 && (
                <div className="flex items-center justify-between p-3 border-t">
                  <span className="text-sm text-muted-foreground">
                    {page * 50 + 1}-{Math.min((page + 1) * 50, totalCount)} {t("bi.of")} {totalCount}
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>{t("bi.back")}</Button>
                    <Button size="sm" variant="outline" disabled={(page + 1) * 50 >= totalCount} onClick={() => setPage(p => p + 1)}>{t("bi.next")}</Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="imports" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("bi.importHistory")}</CardTitle>
              <CardDescription>{t("bi.allPreviousImports")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="text-left p-3">{t("bi.date")}</th>
                      <th className="text-left p-3">{t("bi.file")}</th>
                      <th className="text-left p-3">{t("bi.format")}</th>
                      <th className="text-right p-3">{t("bi.transactions")}</th>
                      <th className="text-right p-3">{t("bi.duplicates")}</th>
                      <th className="text-center p-3">{t("bi.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importLogs.length === 0 ? (
                      <tr><td colSpan={6} className="text-center p-8 text-muted-foreground">{t("bi.noImportsYet")}</td></tr>
                    ) : importLogs.map((log: any) => (
                      <tr key={log.id} className="border-b hover:bg-muted/30">
                        <td className="p-3 whitespace-nowrap">{new Date(log.createdAt).toLocaleDateString("de-CH")}</td>
                        <td className="p-3">{log.fileName}</td>
                        <td className="p-3">
                          <Badge variant="outline">
                            {log.fileFormat === "camt053" ? "camt.053" : log.fileFormat?.replace("csv_", "CSV ")}
                          </Badge>
                        </td>
                        <td className="p-3 text-right">{log.transactionCount}</td>
                        <td className="p-3 text-right">{log.duplicateCount}</td>
                        <td className="p-3 text-center">
                          {log.status === "completed" && <Badge className="bg-green-100 text-green-700">{t("bi.success")}</Badge>}
                          {log.status === "failed" && <Badge variant="destructive">{t("bi.failed")}</Badge>}
                          {log.status === "processing" && <Badge variant="outline">{t("bi.processing")}</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Import Dialog */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("bi.importStatement")}</DialogTitle>
            <DialogDescription>
              {t("bi.supportedFormats")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("bi.bankAccount")}</Label>
              <Select value={importBankId} onValueChange={setImportBankId}>
                <SelectTrigger>
                  <SelectValue placeholder={t("bi.selectBankAccount")} />
                </SelectTrigger>
                <SelectContent>
                  {bankAccounts.map((ba: any) => (
                    <SelectItem key={ba.id} value={String(ba.id)}>{ba.bankName} - {ba.accountName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("bi.selectFile")}</Label>
              <Input type="file" accept=".xml,.csv,.txt" onChange={handleFileSelect} />
              {selectedFile && (
                <p className="text-sm text-muted-foreground mt-1">
                  <FileText className="h-3.5 w-3.5 inline mr-1" />
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handlePreview} disabled={!selectedFile || previewMutation.isPending}>
              {previewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
              {t("bi.preview")}
            </Button>
            <Button onClick={handleImport} disabled={!selectedFile || !importBankId || isImporting}>
              {isImporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
              {t("bi.import")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("bi.importPreview")}</DialogTitle>
            <DialogDescription>
              {t("bi.format")}: {previewData?.format} | {previewData?.totalCount} {t("bi.transactionsFound")}
              {previewData?.errors?.length > 0 && ` | ${previewData.errors.length} ${t("bi.errors")}`}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="text-left p-2">{t("bi.date")}</th>
                  <th className="text-left p-2">{t("bi.counterparty")}</th>
                  <th className="text-right p-2">{t("bi.amount")}</th>
                  <th className="text-left p-2">{t("bi.reference")}</th>
                </tr>
              </thead>
              <tbody>
                {previewData?.transactions?.map((txn: any, i: number) => (
                  <tr key={i} className="border-b">
                    <td className="p-2">{txn.bookingDate}</td>
                    <td className="p-2 max-w-[200px] truncate">{txn.counterpartyName || "-"}</td>
                    <td className={`p-2 text-right font-mono ${txn.creditDebit === "credit" ? "text-green-600" : "text-red-600"}`}>
                      {txn.creditDebit === "credit" ? "+" : ""}{formatCHF(txn.amount)}
                    </td>
                    <td className="p-2 max-w-[150px] truncate text-muted-foreground">{txn.paymentReference || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Matching Dialog */}
      <Dialog open={matchDialogOpen} onOpenChange={setMatchDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("bi.matchSuggestions")}</DialogTitle>
            <DialogDescription>
              {matchSuggestions.length} {t("bi.suggestionsFoundReview")}
            </DialogDescription>
          </DialogHeader>
          {matchSuggestions.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">{t("bi.noOpenMatchesFound")}</p>
          ) : (
            <div className="space-y-3">
              {matchSuggestions.map((s, i) => (
                <Card key={i} className="border">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant={s.confidence >= 80 ? "default" : "outline"}>
                            {s.confidence}% {t("bi.confidence")}
                          </Badge>
                          <Badge variant="outline">{s.matchType === "auto_reference" ? t("bi.reference") : t("bi.amount")}</Badge>
                        </div>
                        <p className="font-medium">{s.customerName} - {s.invoiceNumber}</p>
                        <p className="text-sm text-muted-foreground">
                          {t("bi.invoiceAmount")}: {formatRappen(s.invoiceTotal)} | {t("bi.match")}: {formatRappen(s.matchedAmount)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setMatchSuggestions(prev => prev.filter((_, idx) => idx !== i))}>
                          <XCircle className="h-4 w-4 mr-1" /> {t("bi.reject")}
                        </Button>
                        <Button size="sm" onClick={() => handleApplyMatch(s)}>
                          <CheckCircle2 className="h-4 w-4 mr-1" /> {t("bi.applyMatch")}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
