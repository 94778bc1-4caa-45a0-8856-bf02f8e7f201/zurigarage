import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { Loader2, CircleDot, Mail, CheckCircle2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

export default function ForgotPassword() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const requestResetMutation = trpc.staffAuth.requestReset.useMutation({
    onSuccess: () => {
      setSent(true);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error(t("fp.errorEmailRequired"));
      return;
    }
    requestResetMutation.mutate({ email, origin: window.location.origin });
  };

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100 p-4">
        <Card className="max-w-md w-full shadow-xl">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 p-3 rounded-xl bg-emerald-100 w-fit">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              {t("fp.emailSentTitle")}
            </CardTitle>
            <CardDescription className="text-base">
              {t("fp.emailSentDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              <p className="font-medium">{t("fp.noteLabel")}</p>
              <p dangerouslySetInnerHTML={{ __html: t("fp.noteDesc") }}></p>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate("/termine/login")}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t("fp.backToLogin")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100 p-4">
      <Card className="max-w-md w-full shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-primary/10 w-fit">
            <Mail className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">
            {t("fp.forgotPasswordTitle")}
          </CardTitle>
          <CardDescription className="text-base">
            {t("fp.forgotPasswordDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t("fp.emailLabel")}</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@zuerigarage.ch"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                disabled={requestResetMutation.isPending}
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={requestResetMutation.isPending}
            >
              {requestResetMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("fp.sending")}
                </>
              ) : (
                t("fp.sendLink")
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => navigate("/termine/login")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline"
            >
              <ArrowLeft className="h-3 w-3 inline mr-1" />
              {t("fp.backToLogin")}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
