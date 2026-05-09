import { useState } from "react";
import { useI18n } from "@/lib/i18n";

import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Shield, ShieldAlert, Lock, Unlock, Key, Activity, Users, AlertTriangle, Eye, EyeOff, Search, RefreshCw } from "lucide-react";
import { toast } from "sonner";

const ACTION_LABELS = (t: any): Record<string, string> => ({
  unlock_account: t("sec.actionUnlockAccount"),
  force_password_reset: t("sec.actionForcePasswordReset"),
  create_bank_account: t("sec.actionCreateBankAccount"),
  update_bank_account: t("sec.actionUpdateBankAccount"),
  delete_bank_account: t("sec.actionDeleteBankAccount"),
  staff_registriert: t("sec.actionStaffRegistered"),
  user_role_changed: t("sec.actionUserRoleChanged"),
  user_deleted: t("sec.actionUserDeleted"),
  invitation_created: t("sec.actionInvitationCreated"),
  invitation_revoked: t("sec.actionInvitationRevoked"),
});

export default function SecurityDashboard() {
  const { t } = useI18n();
  const [emailFilter, setEmailFilter] = useState("");
  const [showOnlyFailed, setShowOnlyFailed] = useState(false);
  const [resetDialog, setResetDialog] = useState<{ userId: number; userName: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlockEmail, setUnlockEmail] = useState("");

  const dashboard = trpc.securityHub.securityDashboard.useQuery();
  const loginAttempts = trpc.securityHub.getLoginAttempts.useQuery({
    limit: 100,
    email: emailFilter || undefined,
    onlyFailed: showOnlyFailed,
  });
  const auditLog = trpc.securityHub.getAuditLog.useQuery({ limit: 100 });

  const unlockMut = trpc.securityHub.unlockAccount.useMutation({
    onSuccess: () => {
      toast.success(t("sec.toastAccountUnlocked"));
      dashboard.refetch();
      loginAttempts.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const resetPwMut = trpc.securityHub.forcePasswordReset.useMutation({
    onSuccess: () => {
      toast.success(t("sec.toastPasswordReset"));
      setResetDialog(null);
      setNewPassword("");
      auditLog.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const stats = dashboard.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-blue-500" />
            {t("sec.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("sec.subtitle")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { dashboard.refetch(); loginAttempts.refetch(); auditLog.refetch(); }}>
          <RefreshCw className="h-4 w-4 mr-1" /> {t("sec.refresh")}
        </Button>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="text-sm text-muted-foreground">{t("sec.logins24h")}</div>
              <div className="text-2xl font-bold text-green-600">{stats.successfulLogins24h}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="text-sm text-muted-foreground">{t("sec.failedAttempts24h")}</div>
              <div className="text-2xl font-bold text-orange-500">{stats.failedAttempts24h}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="text-sm text-muted-foreground">{t("sec.failedAttempts7d")}</div>
              <div className="text-2xl font-bold text-red-500">{stats.failedAttempts7d}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Lock className="h-3 w-3" /> {t("sec.locked")}
              </div>
              <div className="text-2xl font-bold text-red-600">{stats.lockedAccounts}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Users className="h-3 w-3" /> {t("sec.activeUsers")}
              </div>
              <div className="text-2xl font-bold">{stats.totalActiveUsers}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Security Policy Info */}
      {stats && (
        <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-sm">
              <ShieldAlert className="h-4 w-4 text-blue-600" />
              <span className="font-medium">{t("sec.securityPolicy")}</span>
              <span>{t("sec.policyLockout").replace("{maxAttempts}", stats.maxAttempts.toString()).replace("{lockoutMinutes}", stats.lockoutMinutes.toString())}</span>
              <span>{t("sec.policyPassword")}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Unlock Account */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Unlock className="h-4 w-4" /> {t("sec.unlockAccountTitle")}
            </CardTitle>
            <CardDescription>{t("sec.unlockAccountDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                placeholder={t("sec.emailPlaceholder")}
                value={unlockEmail}
                onChange={(e) => setUnlockEmail(e.target.value)}
              />
              <Button
                variant="outline"
                disabled={!unlockEmail || unlockMut.isPending}
                onClick={() => {
                  if (unlockEmail) {
                    unlockMut.mutate({ email: unlockEmail });
                    setUnlockEmail("");
                  }
                }}
              >
                {t("sec.unlockBtn")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Force Password Reset */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Key className="h-4 w-4" /> {t("sec.forcePasswordResetTitle")}
            </CardTitle>
            <CardDescription>{t("sec.forcePasswordResetDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {t("sec.forcePasswordResetInfo")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Login Attempts */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4" /> {t("sec.loginAttemptsTitle")}
            </CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("sec.filterEmailPlaceholder")}
                  className="pl-9 w-48 h-9"
                  value={emailFilter}
                  onChange={(e) => setEmailFilter(e.target.value)}
                />
              </div>
              <Button
                variant={showOnlyFailed ? "default" : "outline"}
                size="sm"
                onClick={() => setShowOnlyFailed(!showOnlyFailed)}
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                {t("sec.onlyFailed")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b">
                  <th className="text-left py-2 px-2">{t("sec.colTime")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colEmail")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colStatus")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colIpAddress")}</th>
                </tr>
              </thead>
              <tbody>
                {loginAttempts.data?.map((a) => (
                  <tr key={a.id} className="border-b hover:bg-muted/50">
                    <td className="py-1.5 px-2 text-muted-foreground">
                      {new Date(a.attemptedAt).toLocaleString("de-CH")}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-xs">{a.email}</td>
                    <td className="py-1.5 px-2">
                      <Badge variant={a.success ? "default" : "destructive"} className="text-xs">
                        {a.success ? t("sec.statusSuccess") : t("sec.statusFailed")}
                      </Badge>
                    </td>
                    <td className="py-1.5 px-2 text-muted-foreground font-mono text-xs">
                      {a.ipAddress || "–"}
                    </td>
                  </tr>
                ))}
                {loginAttempts.data?.length === 0 && (
                  <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">{t("sec.noLoginAttempts")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Audit Log */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Eye className="h-4 w-4" /> {t("sec.auditLogTitle")}
          </CardTitle>
          <CardDescription>{t("sec.auditLogDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b">
                  <th className="text-left py-2 px-2">{t("sec.colTime")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colUser")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colAction")}</th>
                  <th className="text-left py-2 px-2">{t("sec.colDescription")}</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.data?.map((log) => (
                  <tr key={log.id} className="border-b hover:bg-muted/50">
                    <td className="py-1.5 px-2 text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("de-CH")}
                    </td>
                    <td className="py-1.5 px-2">{log.userName || t("sec.systemUser")}</td>
                    <td className="py-1.5 px-2">
                      <Badge variant="outline" className="text-xs">
                        {ACTION_LABELS(t)[log.action] || log.action}
                      </Badge>
                    </td>
                    <td className="py-1.5 px-2 text-muted-foreground max-w-xs truncate">
                      {log.description}
                    </td>
                  </tr>
                ))}
                {auditLog.data?.length === 0 && (
                  <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">{t("sec.noAuditEntries")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Password Reset Dialog */}
      <Dialog open={!!resetDialog} onOpenChange={() => { setResetDialog(null); setNewPassword(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sec.resetPasswordDialogTitle").replace("{userName}", resetDialog?.userName || "")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>{t("sec.newPasswordLabel")}</Label>
              <div className="relative mt-1">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("sec.newPasswordPlaceholder")}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-0.5 h-8 w-8 p-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {newPassword.length > 0 && newPassword.length < 12 && (
                <p className="text-xs text-red-500 mt-1">{t("sec.passwordMinLength")}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setResetDialog(null); setNewPassword(""); }}>{t("sec.cancelBtn")}</Button>
            <Button
              variant="destructive"
              disabled={newPassword.length < 12 || resetPwMut.isPending}
              onClick={() => {
                if (resetDialog) {
                  resetPwMut.mutate({ userId: resetDialog.userId, newPassword });
                }
              }}
            >
              {t("sec.resetPasswordBtn")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
