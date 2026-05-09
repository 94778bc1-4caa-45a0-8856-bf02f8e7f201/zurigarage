import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function InviteInvalid() {
  const [, navigate] = useLocation();
  const { t } = useI18n();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-full bg-red-500/10 w-fit">
            <XCircle className="h-8 w-8 text-red-600" />
          </div>
          <CardTitle>{t("ii.title")}</CardTitle>
          <CardDescription>
            {t("ii.description")}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <Button variant="outline" onClick={() => navigate("/")}>
            {t("ii.backToHome")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
