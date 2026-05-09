import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import {
  Users,
  Shield,
  ShieldCheck,
  UserCog,
  User,
  Trash2,
  AlertTriangle,
  Link2,
  Plus,
  Copy,
  XCircle,
  CheckCircle2,
  Clock,
  Mail,
  Settings2,
  Save,
} from "lucide-react";

type UserRole = "user" | "mitarbeiter" | "werkstatt" | "werkstattchef" | "hr" | "buchhalter" | "manager" | "admin" | "geschaeftsfuehrer";
type InviteRole = "mitarbeiter" | "werkstatt" | "werkstattchef" | "hr" | "buchhalter" | "manager" | "admin" | "geschaeftsfuehrer";

const ROLE_ICONS: Record<UserRole, typeof Shield> = {
  geschaeftsfuehrer: Shield,
  admin: Shield,
  manager: ShieldCheck,
  werkstattchef: ShieldCheck,
  hr: ShieldCheck,
  buchhalter: ShieldCheck,
  werkstatt: UserCog,
  mitarbeiter: UserCog,
  user: User,
};

const ROLE_COLORS: Record<UserRole, string> = {
  geschaeftsfuehrer: "bg-purple-500/10 text-purple-700 border-purple-200",
  admin: "bg-red-500/10 text-red-700 border-red-200",
  manager: "bg-amber-500/10 text-amber-700 border-amber-200",
  werkstattchef: "bg-orange-500/10 text-orange-700 border-orange-200",
  hr: "bg-teal-500/10 text-teal-700 border-teal-200",
  buchhalter: "bg-indigo-500/10 text-indigo-700 border-indigo-200",
  werkstatt: "bg-blue-500/10 text-blue-700 border-blue-200",
  mitarbeiter: "bg-green-500/10 text-green-700 border-green-200",
  user: "bg-zinc-500/10 text-zinc-700 border-zinc-200",
};

const ROLE_LABEL_KEYS: Record<UserRole, string> = {
  geschaeftsfuehrer: "role.geschaeftsfuehrer",
  admin: "role.admin",
  manager: "role.manager",
  werkstattchef: "role.werkstattchef",
  hr: "role.hr",
  buchhalter: "role.buchhalter",
  werkstatt: "role.werkstatt",
  mitarbeiter: "role.mitarbeiter",
  user: "role.user",
};

const ROLE_DESC_KEYS: Record<UserRole, string> = {
  geschaeftsfuehrer: "role.geschaeftsfuehrerDesc",
  admin: "role.adminDesc",
  manager: "role.managerDesc",
  werkstattchef: "role.werkstattchefDesc",
  hr: "role.hrDesc",
  buchhalter: "role.buchhalterDesc",
  werkstatt: "role.werkstattDesc",
  mitarbeiter: "role.mitarbeiterDesc",
  user: "role.userDesc",
};

const PERM_DESC_KEYS: Record<string, string> = {
  sms_senden: "perm.smsSenden",
  whatsapp_senden: "perm.whatsappSenden",
  kunde_anlegen: "perm.kundeAnlegen",
  kunde_bearbeiten: "perm.kundeBearbeiten",
  kunde_loeschen: "perm.kundeLoeschen",
  termine_verwalten: "perm.termineVerwalten",
  einlagerung_verwalten: "perm.einlagerungVerwalten",
  kampagnen_senden: "perm.kampagnenSenden",
  vorlagen_verwalten: "perm.vorlagenVerwalten",
};

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { t, dateLocale } = useI18n();
  const utils = trpc.useUtils();

  // ─── Users ─────────────────────────────────────────────────
  const { data: users, isLoading } = trpc.users.list.useQuery();
  const updateRole = trpc.users.updateRole.useMutation({
    onSuccess: () => {
      utils.users.list.invalidate();
      toast.success(t("usr.roleUpdated"));
    },
    onError: (err) => toast.error(err.message || t("usr.roleUpdateError")),
  });
  const removeUser = trpc.users.remove.useMutation({
    onSuccess: () => {
      utils.users.list.invalidate();
      toast.success(t("usr.userRemoved"));
      setDeleteDialog(null);
    },
    onError: (err) => toast.error(err.message || t("usr.userRemoveError")),
  });

  // ─── Invitations ──────────────────────────────────────────
  const { data: invitationsList, isLoading: invitationsLoading } = trpc.invitations.list.useQuery();
  const createInvite = trpc.invitations.create.useMutation({
    onSuccess: (data) => {
      utils.invitations.list.invalidate();
      setLastCreatedUrl(data.inviteUrl);
      navigator.clipboard.writeText(data.inviteUrl).catch(() => {});
      toast.success(t("usr.inviteCreated"));
      setShowCreateDialog(false);
    },
    onError: (err) => toast.error(err.message || t("usr.inviteCreateError")),
  });
  const revokeInvite = trpc.invitations.revoke.useMutation({
    onSuccess: () => {
      utils.invitations.list.invalidate();
      toast.success(t("usr.inviteRevoked"));
    },
    onError: (err) => toast.error(err.message || t("usr.inviteRevokeError")),
  });

  // ─── Permissions ──────────────────────────────────────────
  const { data: permMetadata } = trpc.permissions.metadata.useQuery();
  const setPermissions = trpc.permissions.setForUser.useMutation({
    onSuccess: () => {
      toast.success(t("usr.permsSaved"));
      setPermsDirty(false);
    },
    onError: (err) => toast.error(err.message || t("usr.permsSaveError")),
  });

  // ─── State ─────────────────────────────────────────────────
  const [deleteDialog, setDeleteDialog] = useState<{ id: number; name: string } | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [inviteRole, setInviteRole] = useState<InviteRole>("mitarbeiter");
  const [inviteLabel, setInviteLabel] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteExpiry, setInviteExpiry] = useState(7);
  const [lastCreatedUrl, setLastCreatedUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"users" | "invitations" | "permissions">("users");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [editPerms, setEditPerms] = useState<Record<string, boolean>>({});
  const [permsDirty, setPermsDirty] = useState(false);

  // Load permissions when a user is selected
  const { data: userPerms, isLoading: permsLoading } = trpc.permissions.getForUser.useQuery(
    { userId: selectedUserId! },
    { enabled: !!selectedUserId }
  );

  useEffect(() => {
    if (userPerms) {
      setEditPerms(userPerms);
      setPermsDirty(false);
    }
  }, [userPerms]);

  const handleRoleChange = (userId: number, newRole: UserRole) => {
    updateRole.mutate({ userId, role: newRole });
  };

  const handleDelete = (userId: number) => {
    removeUser.mutate({ userId });
  };

  const handleCreateInvite = () => {
    createInvite.mutate({
      assignedRole: inviteRole,
      label: inviteLabel || undefined,
      email: inviteEmail.trim() || undefined,
      expiresInDays: inviteExpiry,
      origin: window.location.origin,
    });
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("usr.linkCopied"));
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      toast.success(t("usr.linkCopied"));
    }
  };

  const handlePermToggle = (perm: string, val: boolean) => {
    setEditPerms((prev) => ({ ...prev, [perm]: val }));
    setPermsDirty(true);
  };

  const handleSavePerms = () => {
    if (!selectedUserId) return;
    setPermissions.mutate({ userId: selectedUserId, permissions: editPerms });
  };

  const staffUsers = users?.filter((u) => u.role !== "user") ?? [];
  const selectedUser = users?.find((u) => u.id === selectedUserId);

  const roleStats = {
    admin: users?.filter((u) => u.role === "admin").length ?? 0,
    manager: users?.filter((u) => u.role === "manager").length ?? 0,
    werkstattchef: users?.filter((u) => u.role === "werkstattchef").length ?? 0,
    werkstatt: users?.filter((u) => u.role === "werkstatt").length ?? 0,
    mitarbeiter: users?.filter((u) => u.role === "mitarbeiter").length ?? 0,
    hr: users?.filter((u) => u.role === "hr").length ?? 0,
    buchhalter: users?.filter((u) => u.role === "buchhalter").length ?? 0,
    geschaeftsfuehrer: users?.filter((u) => u.role === "geschaeftsfuehrer").length ?? 0,
    user: users?.filter((u) => u.role === "user").length ?? 0,
  };

  const activeInvites = invitationsList?.filter((i) => !i.isUsed && !i.isRevoked && new Date(i.expiresAt) > new Date()).length ?? 0;

  const formatDate = (d: string | Date) => new Date(d).toLocaleDateString(dateLocale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const formatDateTime = (d: string | Date) => new Date(d).toLocaleDateString(dateLocale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const roleLabel = (role: string) => t(ROLE_LABEL_KEYS[role as UserRole] as any) || role;
  const roleDesc = (role: string) => t(ROLE_DESC_KEYS[role as UserRole] as any) || "";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
            <Users className="h-6 w-6 text-primary" />
            {t("usr.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("usr.subtitle")}</p>
        </div>
        <Button onClick={() => { setShowCreateDialog(true); setLastCreatedUrl(null); setInviteLabel(""); setInviteEmail(""); setInviteRole("mitarbeiter"); setInviteExpiry(7); }}>
          <Plus className="h-4 w-4 mr-2" />
          {t("usr.createInvite")}
        </Button>
      </div>

      {/* Role Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {(Object.keys(ROLE_COLORS) as UserRole[]).map((role) => {
          const Icon = ROLE_ICONS[role];
          return (
            <Card key={role} className="border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${ROLE_COLORS[role]}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{roleStats[role]}</p>
                    <p className="text-xs text-muted-foreground">{roleLabel(role)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        <Card className="border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-700 border-amber-200">
                <Link2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activeInvites}</p>
                <p className="text-xs text-muted-foreground">{t("usr.openInvites")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-2 border-b pb-0">
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "users" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("users")}
        >
          <Users className="h-4 w-4 inline mr-2" />
          {t("usr.tabUsers")} ({users?.length ?? 0})
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "invitations" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("invitations")}
        >
          <Link2 className="h-4 w-4 inline mr-2" />
          {t("usr.tabInvitations")} ({invitationsList?.length ?? 0})
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "permissions" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("permissions")}
        >
          <Settings2 className="h-4 w-4 inline mr-2" />
          {t("usr.tabPermissions")}
        </button>
      </div>

      {/* Users Tab */}
      {activeTab === "users" && (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("usr.roleHierarchy")}</CardTitle>
              <CardDescription>{t("usr.roleHierarchyDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(Object.keys(ROLE_COLORS) as UserRole[]).map((role) => {
                  const Icon = ROLE_ICONS[role];
                  return (
                    <div key={role} className={`p-3 rounded-lg border ${ROLE_COLORS[role]}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="h-4 w-4" />
                        <span className="font-medium text-sm">{roleLabel(role)}</span>
                      </div>
                      <p className="text-xs opacity-80">{roleDesc(role)}</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("usr.allUsers")}</CardTitle>
              <CardDescription>{users?.length ?? 0} {t("usr.registeredUsers")}</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : !users || users.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>{t("usr.noUsers")}</p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">ID</TableHead>
                        <TableHead>{t("usr.name")}</TableHead>
                        <TableHead>{t("usr.email")}</TableHead>
                        <TableHead>{t("usr.role")}</TableHead>
                        <TableHead>{t("usr.lastLogin")}</TableHead>
                        <TableHead className="w-[120px]">{t("usr.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u) => {
                        const isCurrentUser = u.id === currentUser?.id;
                        const role = (u.role as UserRole) || "user";
                        const Icon = ROLE_ICONS[role] || User;
                        const canConfigPerms = role !== "user";
                        return (
                          <TableRow key={u.id} className={isCurrentUser ? "bg-primary/5" : ""}>
                            <TableCell className="font-mono text-xs text-muted-foreground">{u.id}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{u.name || "–"}</span>
                                {isCurrentUser && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">{t("usr.you")}</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{u.email || "–"}</TableCell>
                            <TableCell>
                              {isCurrentUser ? (
                                <Badge className={`${ROLE_COLORS[role]} border`}>
                                  <Icon className="h-3 w-3 mr-1" />
                                  {roleLabel(role)}
                                </Badge>
                              ) : (
                                <Select
                                  value={u.role}
                                  onValueChange={(val) => handleRoleChange(u.id, val as UserRole)}
                                  disabled={updateRole.isPending}
                                >
                                  <SelectTrigger className="w-[160px] h-8 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {(Object.keys(ROLE_COLORS) as UserRole[]).map((r) => {
                                      const RIcon = ROLE_ICONS[r];
                                      return (
                                        <SelectItem key={r} value={r}>
                                          <div className="flex items-center gap-2">
                                            <RIcon className="h-3 w-3" />
                                            <span>{roleLabel(r)}</span>
                                          </div>
                                        </SelectItem>
                                      );
                                    })}
                                  </SelectContent>
                                </Select>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {u.lastSignedIn ? formatDateTime(u.lastSignedIn) : "–"}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                {canConfigPerms && !isCurrentUser && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    title={t("usr.configPerms")}
                                    onClick={() => { setSelectedUserId(u.id); setActiveTab("permissions"); }}
                                  >
                                    <Settings2 className="h-4 w-4" />
                                  </Button>
                                )}
                                {!isCurrentUser && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    onClick={() => setDeleteDialog({ id: u.id, name: u.name || t("usr.unknown") })}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Invitations Tab */}
      {activeTab === "invitations" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Link2 className="h-5 w-5" />
              {t("usr.inviteLinks")}
            </CardTitle>
            <CardDescription>{t("usr.inviteLinksDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {invitationsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : !invitationsList || invitationsList.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Link2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>{t("usr.noInvites")}</p>
                <Button className="mt-4" onClick={() => { setShowCreateDialog(true); setLastCreatedUrl(null); }}>
                  <Plus className="h-4 w-4 mr-2" />
                  {t("usr.firstInvite")}
                </Button>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("usr.label")}</TableHead>
                      <TableHead>{t("usr.role")}</TableHead>
                      <TableHead>{t("usr.status")}</TableHead>
                      <TableHead>{t("usr.created")}</TableHead>
                      <TableHead>{t("usr.validUntil")}</TableHead>
                      <TableHead className="w-[120px]">{t("usr.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitationsList.map((inv) => {
                      const isExpired = new Date(inv.expiresAt) < new Date();
                      const inviteUrl = `${window.location.origin}/termine/einladung/${inv.token}`;
                      let statusBadge: React.ReactNode;
                      if (inv.isUsed) {
                        statusBadge = <Badge className="bg-green-500/10 text-green-700 border-green-200 border"><CheckCircle2 className="h-3 w-3 mr-1" />{t("usr.used")}</Badge>;
                      } else if (inv.isRevoked) {
                        statusBadge = <Badge className="bg-red-500/10 text-red-700 border-red-200 border"><XCircle className="h-3 w-3 mr-1" />{t("usr.revoked")}</Badge>;
                      } else if (isExpired) {
                        statusBadge = <Badge className="bg-zinc-500/10 text-zinc-700 border-zinc-200 border"><Clock className="h-3 w-3 mr-1" />{t("usr.expired")}</Badge>;
                      } else {
                        statusBadge = <Badge className="bg-amber-500/10 text-amber-700 border-amber-200 border"><Mail className="h-3 w-3 mr-1" />{t("usr.open")}</Badge>;
                      }
                      return (
                        <TableRow key={inv.id}>
                          <TableCell className="font-medium">{inv.label || <span className="text-muted-foreground italic">{t("usr.noLabel")}</span>}</TableCell>
                          <TableCell><Badge className={`${ROLE_COLORS[inv.assignedRole as UserRole] || ""} border`}>{roleLabel(inv.assignedRole)}</Badge></TableCell>
                          <TableCell>{statusBadge}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{formatDate(inv.createdAt)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{formatDate(inv.expiresAt)}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {!inv.isUsed && !inv.isRevoked && !isExpired && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copyToClipboard(inviteUrl)} title={t("usr.copyLink")}>
                                    <Copy className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => revokeInvite.mutate({ id: inv.id })} disabled={revokeInvite.isPending} title={t("usr.revoke")}>
                                    <XCircle className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Permissions Tab */}
      {activeTab === "permissions" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Settings2 className="h-5 w-5" />
                {t("usr.staff")}
              </CardTitle>
              <CardDescription>{t("usr.selectUserPerms")}</CardDescription>
            </CardHeader>
            <CardContent>
              {staffUsers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <UserCog className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t("usr.noStaff")}</p>
                  <p className="text-xs mt-1">{t("usr.assignRoleFirst")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {staffUsers.map((u) => {
                    const role = (u.role as UserRole) || "user";
                    const Icon = ROLE_ICONS[role] || User;
                    const isSelected = selectedUserId === u.id;
                    return (
                      <button
                        key={u.id}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                            : "border-border hover:bg-accent/50"
                        }`}
                        onClick={() => setSelectedUserId(u.id)}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-1.5 rounded-md ${ROLE_COLORS[role]}`}>
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{u.name || t("usr.unknown")}</p>
                            <p className="text-xs text-muted-foreground truncate">{u.email || "–"}</p>
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {roleLabel(role)}
                          </Badge>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Permissions Config */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    {selectedUser ? (
                      <span className="flex items-center gap-2">
                        {t("usr.permsFor")} {selectedUser.name || t("usr.unknown")}
                        <Badge className={`${ROLE_COLORS[selectedUser.role as UserRole] || ""} border text-[10px]`}>
                          {roleLabel(selectedUser.role)}
                        </Badge>
                      </span>
                    ) : (
                      t("usr.configurePerms")
                    )}
                  </CardTitle>
                  <CardDescription>
                    {selectedUser
                      ? (selectedUser.role === "admin" || selectedUser.role === "geschaeftsfuehrer")
                        ? t("usr.adminAutoPerms")
                        : t("usr.toggleModules")
                      : t("usr.selectUserFromList")}
                  </CardDescription>
                </div>
                {selectedUser && permsDirty && (
                  <Button onClick={handleSavePerms} disabled={setPermissions.isPending} size="sm">
                    <Save className="h-4 w-4 mr-2" />
                    {setPermissions.isPending ? t("usr.saving") : t("usr.save")}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!selectedUser ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Settings2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>{t("usr.selectUser")}</p>
                </div>
              ) : permsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : (
                <div className="space-y-6">
                  {permMetadata?.groups?.map((group) => (
                    <div key={group.label}>
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                        {group.label}
                      </h3>
                      <div className="space-y-3">
                        {group.permissions.map((perm) => {
                          const label = permMetadata.labels[perm] || perm;
                          const isGranted = editPerms[perm] === true;
                          const descKey = PERM_DESC_KEYS[perm];
                          return (
                            <div
                              key={perm}
                              className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
                                isGranted ? "bg-green-500/5 border-green-200" : "bg-background border-border"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${isGranted ? "bg-green-500" : "bg-zinc-300"}`} />
                                <div>
                                  <p className="text-sm font-medium">{label}</p>
                                  {descKey && (
                                    <p className="text-xs text-muted-foreground">{t(descKey as any)}</p>
                                  )}
                                </div>
                              </div>
                              <Switch
                                checked={isGranted}
                                onCheckedChange={(val) => handlePermToggle(perm, val)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {permsDirty && (
                    <div className="flex justify-end pt-4 border-t">
                      <Button onClick={handleSavePerms} disabled={setPermissions.isPending}>
                        <Save className="h-4 w-4 mr-2" />
                        {setPermissions.isPending ? t("usr.savingPerms") : t("usr.savePerms")}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Last Created URL Banner */}
      {lastCreatedUrl && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm mb-1">{t("usr.inviteLinkCreated")}</p>
                <p className="text-xs text-muted-foreground mb-2">{t("usr.shareLink")}</p>
                <div className="flex gap-2 items-center">
                  <code className="text-xs bg-background px-3 py-1.5 rounded border flex-1 truncate">{lastCreatedUrl}</code>
                  <Button size="sm" variant="outline" onClick={() => copyToClipboard(lastCreatedUrl)}>
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    {t("usr.copy")}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Invitation Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              {t("usr.newInvite")}
            </DialogTitle>
            <DialogDescription>{t("usr.newInviteDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t("usr.nameLabel")}</Label>
              <Input placeholder="z.B. Max Muster" value={inviteLabel} onChange={(e) => setInviteLabel(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t("usr.emailLabel")}</Label>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input type="email" placeholder="mitarbeiter@beispiel.ch" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              </div>
              <p className="text-xs text-muted-foreground">{t("usr.emailHint")}</p>
            </div>
            <div className="space-y-2">
              <Label>{t("usr.assignRole")}</Label>
              <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as InviteRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROLE_COLORS) as UserRole[]).filter((r) => r !== "user").map((role) => (
                    <SelectItem key={role} value={role}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{roleLabel(role)}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("usr.validity")}</Label>
              <Select value={String(inviteExpiry)} onValueChange={(v) => setInviteExpiry(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 {t("usr.day")}</SelectItem>
                  <SelectItem value="3">3 {t("usr.days")}</SelectItem>
                  <SelectItem value="7">7 {t("usr.days")}</SelectItem>
                  <SelectItem value="14">14 {t("usr.days")}</SelectItem>
                  <SelectItem value="30">30 {t("usr.days")}</SelectItem>
                  <SelectItem value="90">90 {t("usr.days")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>{t("usr.cancel")}</Button>
            <Button onClick={handleCreateInvite} disabled={createInvite.isPending}>
              {createInvite.isPending ? t("usr.creating") : t("usr.createInvite")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              {t("usr.removeUser")}
            </DialogTitle>
            <DialogDescription>
              {t("usr.removeConfirm").replace("{name}", deleteDialog?.name || "")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>{t("usr.cancel")}</Button>
            <Button variant="destructive" onClick={() => deleteDialog && handleDelete(deleteDialog.id)} disabled={removeUser.isPending}>
              {removeUser.isPending ? t("usr.removing") : t("usr.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
