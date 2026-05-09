import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useParams, useLocation } from "wouter";
import { Loader2, Shield, ShieldCheck, UserCog, CheckCircle2, XCircle, Link2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

export default function InviteLanding() {
  const { token } = useParams<{ token: string }>();
  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { t } = useI18n();

  const ROLE_DISPLAY: Record<string, { label: string; description: string; color: string; icon: typeof Shield }> = {
    admin: {
      label: t("il.roles.admin.label"),
      description: t("il.roles.admin.description"),
      color: "bg-red-500/10 text-red-700 border-red-200",
      icon: Shield,
    },
    geschaeftsfuehrer: {
      label: t("il.roles.geschaeftsfuehrer.label"),
      description: t("il.roles.geschaeftsfuehrer.description"),
      color: "bg-purple-500/10 text-purple-700 border-purple-200",
      icon: Shield,
    },
    werkstattchef: {
      label: t("il.roles.werkstattchef.label"),
      description: t("il.roles.werkstattchef.description"),
      color: "bg-blue-500/10 text-blue-700 border-blue-200",
      icon: ShieldCheck,
    },
    buchhalter: {
      label: t("il.roles.buchhalter.label"),
      description: t("il.roles.buchhalter.description"),
      color: "bg-amber-500/10 text-amber-700 border-amber-200",
      icon: ShieldCheck,
    },
    hr: {
      label: t("il.roles.hr.label"),
      description: t("il.roles.hr.description"),
      color: "bg-cyan-500/10 text-cyan-700 border-cyan-200",
      icon: UserCog,
    },
    werkstatt: {
      label: t("il.roles.werkstatt.label"),
      description: t("il.roles.werkstatt.description"),
      color: "bg-green-500/10 text-green-700 border-green-200",
      icon: UserCog,
    },
    mitarbeiter: {
      label: t("il.roles.mitarbeiter.label"),
      description: t("il.roles.mitarbeiter.description"),
      color: "bg-zinc-500/10 text-zinc-700 border-zinc-200",
      icon: UserCog,
    },
  };

  const { data: validation, isLoading } = trpc.invitations.validate.useQuery(
    { token: token || "" },
    { enabled: !!token }
  );

  const acceptInvite = trpc.invitations.accept.useMutation({
    onSuccess: (data) => {
      const roleLabel = ROLE_DISPLAY[data.role]?.label || data.role;
      toast.success(t("il.toast.welcome").replace("{role}", roleLabel));
      utils.auth.me.invalidate();
      setTimeout(() => navigate("/termine/dashboard"), 1500);
    },
    onError: (err) => toast.error(err.message),
  });

  // Build login URL with invite token in state
  const getInviteLoginUrl = () => {
    const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
    const appId = import.meta.env.VITE_APP_ID;
    const redirectUri = `${window.location.origin}/api/oauth/callback`;
    const state = btoa(`${redirectUri}|invite:${token}`);

    const url = new URL(`${oauthPortalUrl}/app-auth`);
    url.searchParams.set("appId", appId);
    url.searchParams.set("redirectUri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("type", "signIn");
    return url.toString();
  };

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">{t("il.loading.validating")}</p>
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
            <CardTitle>{t("il.invalid.title")}</CardTitle>
            <CardDescription>
              {validation?.reason || t("il.invalid.defaultReason")}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button variant="outline" onClick={() => navigate("/")}>
              {t("il.invalid.homeBtn")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const roleConf = ROLE_DISPLAY[validation.assignedRole || "mitarbeiter"];
  const RoleIcon = roleConf?.icon || UserCog;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-full bg-primary/10 w-fit">
            <Link2 className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-xl">{t("il.valid.title")}</CardTitle>
          <CardDescription>
            {validation.label
              ? t("il.valid.invitedAs").replace("{label}", validation.label)
              : t("il.valid.invitedTeam")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Role Info */}
          <div className={`p-4 rounded-lg border ${roleConf?.color || ""}`}>
            <div className="flex items-center gap-3 mb-2">
              <RoleIcon className="h-5 w-5" />
              <span className="font-semibold">{roleConf?.label || validation.assignedRole}</span>
            </div>
            <p className="text-sm opacity-80">{roleConf?.description}</p>
          </div>

          {/* Action */}
          {user ? (
            // Already logged in - accept directly
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                {t("il.valid.loggedInAs")} <strong>{user.name || user.email || t("il.valid.defaultUser")}</strong>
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
                    {t("il.valid.accepting")}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    {t("il.valid.acceptBtn")}
                  </>
                )}
              </Button>
            </div>
          ) : (
            // Not logged in - redirect to login with invite token
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                {t("il.valid.notLoggedIn")}
              </p>
              <Button
                className="w-full"
                size="lg"
                onClick={() => { window.location.href = getInviteLoginUrl(); }}
              >
                {t("il.valid.loginBtn")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
