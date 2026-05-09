import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { Loader2, CircleDot, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

export default function StaffLogin() {
  const { t } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const utils = trpc.useUtils();

  const loginMutation = trpc.staffAuth.login.useMutation({
    onSuccess: (data) => {
      toast.success(`${t("sl.welcomeBack")}${data.name ? `, ${data.name}` : ""}!`);
      utils.auth.me.invalidate();
      setTimeout(() => navigate("/termine/dashboard"), 500);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  // If already logged in, redirect to dashboard
  if (!authLoading && user) {
    navigate("/termine/dashboard");
    return null;
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error(t("sl.enterEmailPassword"));
      return;
    }
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100 p-4">
      <Card className="max-w-md w-full shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-primary/10 w-fit">
            <CircleDot className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Züri Garage
          </CardTitle>
          <CardDescription className="text-base">
            {t("sl.staffLogin")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t("sl.email")}</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@zuerigarage.ch"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                disabled={loginMutation.isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t("sl.password")}</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  disabled={loginMutation.isPending}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("sl.loggingIn")}
                </>
              ) : (
                t("sl.login")
              )}
            </Button>
          </form>

          {loginMutation.isError && (
            <div className="mt-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm text-center">
              {loginMutation.error.message}
            </div>
          )}

          <div className="mt-4 text-center">
            <button
              onClick={() => navigate("/termine/passwort-vergessen")}
              className="text-sm text-primary hover:text-primary/80 transition-colors underline-offset-4 hover:underline"
            >
              {t("sl.forgotPassword")}
            </button>
          </div>

          <div className="mt-4 text-center">
            <button
              onClick={() => navigate("/")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline"
            >
              {t("sl.backToHome")}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
