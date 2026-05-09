import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CircleDot, CalendarDays, Clock, XCircle, CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { useState } from "react";
import { useParams } from "wouter";
import { SERVICE_TYPES } from "@shared/booking";
import { useI18n, LanguageSwitcher } from "@/lib/i18n";

export default function CancelBooking() {
  const { token } = useParams<{ token: string }>();
  const [showConfirm, setShowConfirm] = useState(false);
  const { t } = useI18n();

  const appointmentQuery = trpc.booking.getByToken.useQuery(
    { token: token || "" },
    { enabled: !!token, retry: false }
  );

  const cancelMutation = trpc.booking.cancelByToken.useMutation({
    onSuccess: () => {
      appointmentQuery.refetch();
    },
  });

  const formatDate = (dateMs: number) => {
    const d = new Date(dateMs);
    return d.toLocaleDateString("de-CH", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const handleCancel = () => {
    if (token) {
      cancelMutation.mutate({ token });
      setShowConfirm(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-2xl mx-auto px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary text-primary-foreground">
              <CircleDot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Züri Garage</h1>
              <p className="text-xs text-muted-foreground">{t("cancel.title")}</p>
            </div>
          </div>
          <LanguageSwitcher />
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Loading */}
        {appointmentQuery.isLoading && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">{t("cancel.loading")}</p>
          </div>
        )}

        {/* Error / Not Found */}
        {appointmentQuery.isError && (
          <Card>
            <CardContent className="pt-8 pb-8">
              <div className="text-center space-y-4">
                <AlertTriangle className="h-12 w-12 mx-auto text-amber-500" />
                <h2 className="text-xl font-bold">{t("cancel.notFound")}</h2>
                <p className="text-muted-foreground max-w-md mx-auto">
                  {t("cancel.notFoundDesc")}
                </p>
                <Button variant="outline" onClick={() => window.location.href = "https://www.zurigarage.info"}>
                  {t("booking.backToHome")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Appointment Found */}
        {appointmentQuery.data && (
          <>
            {/* Already cancelled */}
            {appointmentQuery.data.status === "cancelled" && (
              <Card>
                <CardContent className="pt-8 pb-8">
                  <div className="text-center space-y-4">
                    <CheckCircle2 className="h-12 w-12 mx-auto text-emerald-500" />
                    <h2 className="text-xl font-bold">{t("cancel.success")}</h2>
                    <p className="text-muted-foreground">
                      {cancelMutation.isSuccess
                        ? t("cancel.success")
                        : t("cancel.alreadyCancelled")}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      <Button variant="outline" onClick={() => window.location.href = "https://www.zurigarage.info"}>
                        {t("booking.backToHome")}
                      </Button>
                      <Button onClick={() => window.location.href = "/termine"}>
                        {t("cancel.backToBooking")}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Already completed */}
            {appointmentQuery.data.status === "completed" && (
              <Card>
                <CardContent className="pt-8 pb-8">
                  <div className="text-center space-y-4">
                    <CheckCircle2 className="h-12 w-12 mx-auto text-blue-500" />
                    <h2 className="text-xl font-bold">{t("cancel.completedTitle")}</h2>
                    <p className="text-muted-foreground">
                      {t("cancel.completedDesc")}
                    </p>
                    <Button variant="outline" onClick={() => window.location.href = "https://www.zurigarage.info"}>
                      {t("booking.backToHome")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Active - can cancel */}
            {appointmentQuery.data.status === "confirmed" && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-bold">{t("cancel.title")}</h2>
                  <p className="text-muted-foreground">
                    {t("cancel.confirmQuestion")}
                  </p>
                </div>

                <Card>
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <CalendarDays className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm text-muted-foreground">{t("booking.summary.date")}</p>
                          <p className="font-semibold">{formatDate(appointmentQuery.data.appointmentDate)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Clock className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm text-muted-foreground">{t("booking.summary.time")}</p>
                          <p className="font-semibold">{appointmentQuery.data.timeSlot} Uhr</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <CircleDot className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm text-muted-foreground">{t("booking.summary.service")}</p>
                          <p className="font-semibold">
                            {SERVICE_TYPES[appointmentQuery.data.serviceType as keyof typeof SERVICE_TYPES]}
                          </p>
                        </div>
                      </div>
                      <div className="border-t pt-3 mt-3">
                        <p className="text-sm text-muted-foreground">
                          {t("booking.name")}: <strong>{appointmentQuery.data.customerName}</strong>
                        </p>
                        {appointmentQuery.data.licensePlate && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {t("booking.licensePlate")}: <strong className="font-mono">{appointmentQuery.data.licensePlate}</strong>
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="destructive"
                    size="lg"
                    className="flex-1"
                    onClick={() => setShowConfirm(true)}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <XCircle className="h-4 w-4 mr-2" />
                    )}
                    {t("cancel.confirm")}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1"
                    onClick={() => window.location.href = "https://www.zurigarage.info"}
                  >
                    {t("booking.backToHome")}
                  </Button>
                </div>

                {cancelMutation.isError && (
                  <p className="text-sm text-destructive text-center">
                    {t("booking.error")}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cancel.dialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("cancel.dialogDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel.cancelButton")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("cancel.dialogConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Footer */}
      <div className="border-t mt-8">
        <div className="max-w-2xl mx-auto px-4 py-6">
          <p className="text-center text-sm text-muted-foreground">
            {t("home.footer")} · {t("home.footer.desc")}
          </p>
        </div>
      </div>
    </div>
  );
}
