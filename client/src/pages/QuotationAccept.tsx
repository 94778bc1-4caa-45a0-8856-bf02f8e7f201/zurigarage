import { useState, useRef, useEffect } from "react";
import { useI18n } from "@/lib/i18n";

import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  FileText,
  CheckCircle2,
  Loader2,
  Clock,
  XCircle,
  PenLine,
  Eraser,
  ThumbsDown,
} from "lucide-react";

export default function QuotationAccept() {
  const { t } = useI18n();
  const [, params] = useRoute("/offerte/:token");
  const token = params?.token || "";
  const [accepted, setAccepted] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [signerName, setSignerName] = useState("");
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { data: quotation, isLoading, error } = trpc.quotation.getByToken.useQuery(
    { token },
    { enabled: !!token }
  );

  const acceptMutation = trpc.quotation.respond.useMutation({
    onSuccess: () => {
      setAccepted(true);
      toast.success(t("qa.toast.accepted"));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const rejectMutation = trpc.quotation.respond.useMutation({
    onSuccess: () => {
      setRejected(true);
      toast.success(t("qa.toast.rejected"));
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Canvas drawing logic
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, [quotation]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setIsDrawing(true);
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasSignature(true);
  };

  const endDraw = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const getSignatureData = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL("image/png");
  };

  const handleAccept = () => {
    if (!signerName.trim()) {
      toast.error(t("qa.toast.nameRequired"));
      return;
    }
    if (!hasSignature) {
      toast.error(t("qa.toast.signatureRequired"));
      return;
    }
    const signatureData = getSignatureData();
    acceptMutation.mutate({
      token,
      accepted: true,
      signerName: signerName.trim(),
      signatureData: signatureData || undefined,
    });
  };

  const handleReject = () => {
    rejectMutation.mutate({
      token,
      accepted: false,
      response: rejectReason || undefined,
    });
  };

  const formatCHF = (amount: number) =>
    new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(amount);

  const formatDate = (ts: number | Date) => {
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !quotation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-8 text-center">
            <XCircle className="h-16 w-16 mx-auto mb-4 text-red-500" />
            <h2 className="text-xl font-bold mb-2">{t("qa.error.notFound")}</h2>
            <p className="text-muted-foreground">
              Dieser Link ist ungültig oder die Offerte ist abgelaufen.
              Bitte kontaktieren Sie uns direkt.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isAccepted = accepted || quotation.status === "akzeptiert";
  const isRejected = rejected || quotation.status === "abgelehnt";
  const isExpired = quotation.status === "abgelaufen" || quotation.status === "storniert";
  const canRespond = quotation.status === "gesendet" && !accepted && !rejected;

  return (
    <div className="min-h-screen bg-zinc-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">{t("qa.header.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("qa.header.subtitle")} {quotation.quotationNumber}</p>
        </div>

        {/* Status Banners */}
        {isAccepted && (
          <Card className="border-green-200 bg-green-50">
            <CardContent className="pt-6 text-center">
              <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-600" />
              <h2 className="text-lg font-bold text-green-800">{t("qa.status.accepted.title")}</h2>
              <p className="text-green-700 text-sm mt-1">
                {t("qa.status.accepted.desc")}
              </p>
            </CardContent>
          </Card>
        )}

        {isRejected && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="pt-6 text-center">
              <ThumbsDown className="h-12 w-12 mx-auto mb-3 text-amber-500" />
              <h2 className="text-lg font-bold text-amber-800">{t("qa.status.rejected.title")}</h2>
              <p className="text-amber-700 text-sm mt-1">
                {t("qa.status.rejected.desc")}
              </p>
            </CardContent>
          </Card>
        )}

        {isExpired && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6 text-center">
              <Clock className="h-12 w-12 mx-auto mb-3 text-red-500" />
              <h2 className="text-lg font-bold text-red-800">{t("qa.status.expired.title")}</h2>
              <p className="text-red-700 text-sm mt-1">
                {t("qa.status.expired.desc")}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Quotation Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Offerte Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">{t("qa.details.number")}</span>{" "}
                <span className="font-mono font-bold">{quotation.quotationNumber}</span>
              </div>
              <div>
                <span className="text-muted-foreground">{t("qa.details.date")}</span>{" "}
                {formatDate(quotation.createdAt)}
              </div>
              {quotation.validUntil && (
                <div>
                  <span className="text-muted-foreground">{t("qa.details.validUntil")}</span>{" "}
                  {formatDate(quotation.validUntil)}
                </div>
              )}
              <div>
                <span className="text-muted-foreground">{t("qa.details.status")}</span>{" "}
                <Badge variant="outline">
                  {quotation.status === "gesendet" ? t("qa.details.statusOpen") : quotation.status === "akzeptiert" ? t("qa.details.statusAccepted") : quotation.status}
                </Badge>
              </div>
            </div>

            {quotation.title && (
              <div>
                <span className="text-sm text-muted-foreground">{t("qa.details.subject")}</span>
                <p className="font-medium">{quotation.title}</p>
              </div>
            )}

            {quotation.description && (
              <div>
                <span className="text-sm text-muted-foreground">{t("qa.details.remarks")}</span>
                <p className="text-sm mt-1">{quotation.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Positions */}
        {quotation.items && quotation.items.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("qa.items.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("qa.items.desc")}</TableHead>
                    <TableHead className="text-right">{t("qa.items.qty")}</TableHead>
                    <TableHead className="text-right">{t("qa.items.price")}</TableHead>
                    <TableHead className="text-right">{t("qa.items.total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotation.items.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.itemType === "arbeit" ? t("qa.items.typeWork") : item.itemType === "material" ? t("qa.items.typeMaterial") : t("qa.items.typeExternal")}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                      <TableCell className="text-right">{formatCHF(item.unitPrice / 100)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCHF(item.totalPrice / 100)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Totals */}
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("qa.totals.subtotal")}</span>
                <span>{formatCHF(quotation.subtotal / 100)}</span>
              </div>
              {quotation.discountAmount > 0 && (
                <div className="flex justify-between text-sm text-red-600">
                  <span>{t("qa.totals.discount")} ({quotation.discountPercent}%)</span>
                  <span>-{formatCHF(quotation.discountAmount / 100)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("qa.totals.vat")} ({quotation.vatRate}%)</span>
                <span>{formatCHF(quotation.vatAmount / 100)}</span>
              </div>
              <div className="flex justify-between font-bold text-xl border-t pt-3 mt-3">
                <span>{t("qa.items.total")}</span>
                <span>{formatCHF(quotation.total / 100)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Accept / Reject Section */}
        {canRespond && !showRejectForm && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="pt-6 space-y-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-4">
                  {t("qa.action.prompt")}
                </p>
              </div>

              {/* Signer Name */}
              <div className="space-y-2">
                <Label htmlFor="signerName">{t("qa.action.nameLabel")}</Label>
                <Input
                  id="signerName"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder={t("qa.action.namePlaceholder")}
                  className="bg-white"
                />
              </div>

              {/* Signature Canvas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t("qa.action.sigLabel")}</Label>
                  {hasSignature && (
                    <Button variant="ghost" size="sm" onClick={clearCanvas}>
                      <Eraser className="h-4 w-4 mr-1" />
                      Löschen
                    </Button>
                  )}
                </div>
                <div className="relative border-2 border-dashed border-zinc-300 rounded-lg bg-white overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    className="w-full h-32 cursor-crosshair touch-none"
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    onTouchStart={startDraw}
                    onTouchMove={draw}
                    onTouchEnd={endDraw}
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="flex items-center gap-2 text-zinc-400">
                        <PenLine className="h-5 w-5" />
                        <span className="text-sm">{t("qa.action.signHere")}</span>
                      </div>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("qa.action.drawDesc")}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <Button
                  size="lg"
                  className="flex-1 text-lg py-6"
                  onClick={handleAccept}
                  disabled={acceptMutation.isPending}
                >
                  {acceptMutation.isPending ? (
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 mr-2" />
                  )}
                  Offerte akzeptieren
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="py-6"
                  onClick={() => setShowRejectForm(true)}
                >
                  <ThumbsDown className="h-5 w-5 mr-2" />
                  Ablehnen
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Reject Form */}
        {canRespond && showRejectForm && (
          <Card className="border-amber-200 bg-amber-50/50">
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-semibold">{t("qa.reject.title")}</h3>
              <div className="space-y-2">
                <Label>{t("qa.reject.reasonLabel")}</Label>
                <Textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={t("qa.reject.reasonPlaceholder")}
                  className="bg-white"
                />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setShowRejectForm(false)}>
                  Zurück
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleReject}
                  disabled={rejectMutation.isPending}
                >
                  {rejectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Offerte ablehnen
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground py-4">
          <p>{t("qa.footer.line1")}</p>
          <p className="mt-1">{t("qa.footer.line2")}</p>
        </div>
      </div>
    </div>
  );
}
