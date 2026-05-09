import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useParams, useLocation } from "wouter";
import { Loader2, Shield, ShieldCheck, UserCog, CircleDot, Eye, EyeOff, XCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

export default function InviteRegister() {
  const { t } = useI18n();
  const { token } = useParams<{ token: string }>();
  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const ROLE_DISPLAY: Record<string, { label: string; description: string; color: string; icon: typeof Shield }> = {
    admin: {
      label: t("ir.roles.admin.label"),
      description: t("ir.roles.admin.desc"),
      color: "bg-red-500/10 text-red-700 border-red-200",
      icon: Shield,
    },
    geschaeftsfuehrer: {
      label: t("ir.roles.geschaeftsfuehrer.label"),
      description: t("ir.roles.geschaeftsfuehrer.desc"),
      color: "bg-purple-500/10 text-purple-700 border-purple-200",
      icon: Shield,
    },
    werkstattchef: {
      label: t("ir.roles.werkstattchef.label"),
      description: t("ir.roles.werkstattchef.desc"),
      color: "bg-blue-500/10 text-blue-700 border-blue-200",
      icon: ShieldCheck,
    },
    buchhalter: {
      label: t("ir.roles.buchhalter.label"),
      description: t("ir.roles.buchhalter.desc"),
      color: "bg-amber-500/10 text-amber-700 border-amber-200",
      icon: ShieldCheck,
    },
    hr: {
      label: t("ir.roles.hr.label"),
      description: t("ir.roles.hr.desc"),
      color: "bg-cyan-500/10 text-cyan-700 border-cyan-200",
      icon: UserCog,
    },
    werkstatt: {
      label: t("ir.roles.werkstatt.label"),
      description: t("ir.roles.werkstatt.desc"),
      color: "bg-green-500/10 text-green-700 border-green-200",
      icon: UserCog,
    },
    mitarbeiter: {
      label: t("ir.roles.mitarbeiter.label"),
      description: t("ir.roles.mitarbeiter.desc"),
      color: "bg-zinc-500/10 text-zinc-700 border-zinc-200",
      icon: UserCog,
    },
  };

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [registered, setRegistered] = useState(false);

  const { data: validation, isLoading } = trpc.invitations.validate.useQuery(
    { token: token || "" },
    { enabled: !!token }
  );

  const registerMutation = trpc.staffAuth.register.useMutation({
    onSuccess: (data) => {
      setRegistered(true);
      toast.success(t("ir.toast.accountCreated"));
      utils.auth.me.invalidate();
      setTimeout(() => navigate("/termine/dashboard"), 2000);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  // If already logged in and invitation is valid, allow accepting via the old flow
  const acceptInvite = trpc.invitations.accept.useMutation({
    onSuccess: (data) => {
      toast.success(t("ir.toast.welcomeRole").replace("{role}", ROLE_DISPLAY[data.role]?.label || data.role));
      utils.auth.me.invalidate();
      setTimeout(() => navigate("/termine/dashboard"), 1500);
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">{t("ir.checkingInvite")}</p>
        </div>
      </div>
    );
  }

  // Invalid invitation
  if (!validation?.valid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-full bg-red-500/10 w-fit">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
            <CardTitle>{t("ir.inviteInvalid.title")}</CardTitle>
            <CardDescription>
              {validation?.reason || t("ir.inviteInvalid.desc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button variant="outline" onClick={() => navigate("/")}>
              {t("ir.btn.toHome")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Registration success
  if (registered) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-full bg-green-500/10 w-fit">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <CardTitle>{t("ir.accountCreated.title")}</CardTitle>
            <CardDescription>
              {t("ir.accountCreated.desc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const roleConf = ROLE_DISPLAY[validation.assignedRole || "mitarbeiter"];
  const RoleIcon = roleConf?.icon || UserCog;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== passwordConfirm) {
      toast.error(t("ir.error.passwordsNotMatch"));
      return;
    }
    if (password.length < 6) {
      toast.error(t("ir.error.passwordLength"));
      return;
    }
    registerMutation.mutate({
      token: token || "",
      name,
      email,
      password,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100 p-4">
      <Card className="max-w-lg w-full shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-primary/10 w-fit">
            <CircleDot className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-xl font-bold tracking-tight">
            {t("ir.welcome.title")}
          </CardTitle>
          <CardDescription>
            {validation.label
              ? t("ir.welcome.invitedAs").replace("{label}", validation.label)
              : t("ir.welcome.invitedTeam")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Role Info */}
          <div className={`p-4 rounded-lg border ${roleConf?.color || ""}`}>
            <div className="flex items-center gap-3 mb-1">
              <RoleIcon className="h-5 w-5" />
              <span className="font-semibold">{roleConf?.label || validation.assignedRole}</span>
            </div>
            <p className="text-sm opacity-80">{roleConf?.description}</p>
          </div>

          {/* If already logged in via OAuth, allow direct acceptance */}
          {user ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                {t("ir.loggedInAs")} <strong>{user.name || user.email || t("ir.user")}</strong>
              </p>
              <Button
                className="w-full"
                size="lg"
                onClick={() => acceptInvite.mutate({ token: token || "" })}
                disabled={acceptInvite.isPending}
              >
                {acceptInvite.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("ir.btn.accepting")}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    {t("ir.btn.acceptInvite")}
                  </>
                )}
              </Button>
            </div>
          ) : (
            /* Registration form */
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t("ir.form.fullName")}</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder={t("ir.form.fullNamePlaceholder")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                  minLength={2}
                  disabled={registerMutation.isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-email">{t("ir.form.email")}</Label>
                <Input
                  id="reg-email"
                  type="email"
                  placeholder={t("ir.form.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  disabled={registerMutation.isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-password">{t("ir.form.createPassword")}</Label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("ir.form.passwordPlaceholder")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    disabled={registerMutation.isPending}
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
              <div className="space-y-2">
                <Label htmlFor="reg-password-confirm">{t("ir.form.confirmPassword")}</Label>
                <Input
                  id="reg-password-confirm"
                  type={showPassword ? "text" : "password"}
                  placeholder={t("ir.form.confirmPasswordPlaceholder")}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  disabled={registerMutation.isPending}
                />
                {passwordConfirm && password !== passwordConfirm && (
                  <p className="text-xs text-destructive">{t("ir.error.passwordsNotMatch")}</p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={registerMutation.isPending || (!!passwordConfirm && password !== passwordConfirm)}
              >
                {registerMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("ir.btn.creatingAccount")}
                  </>
                ) : (
                  t("ir.btn.createAccount")
                )}
              </Button>
            </form>
          )}

          {registerMutation.isError && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm text-center">
              {registerMutation.error.message}
            </div>
          )}

          {/* Link to login for existing staff */}
          {!user && (
            <div className="text-center pt-2 border-t">
              <p className="text-sm text-muted-foreground">
                {t("ir.alreadyHaveAccount")}{" "}
                <button
                  onClick={() => navigate("/termine/login")}
                  className="text-primary hover:underline font-medium"
                  type="button"
                >
                  {t("ir.btnLoginHere")}
                </button>
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
