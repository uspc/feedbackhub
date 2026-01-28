import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Brain,
  Mail,
  Shield,
  Settings as SettingsIcon,
  Save,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Settings() {
  const [aiScoringGlobal, setAiScoringGlobal] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/settings", {
        aiScoringGlobal,
        emailNotifications,
        smtp: {
          host: smtpHost,
          port: parseInt(smtpPort),
          user: smtpUser,
        },
      });
    },
    onSuccess: () => {
      toast({
        title: "Settings saved",
        description: "Your configuration has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Configure your application preferences and integrations.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6" data-testid="card-ai-settings">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Brain className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">AI Scoring</h2>
              <p className="text-sm text-muted-foreground">Configure AI-powered analysis</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label>Enable by Default</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically enable AI scoring for new surveys
                </p>
              </div>
              <Switch
                checked={aiScoringGlobal}
                onCheckedChange={setAiScoringGlobal}
                data-testid="switch-ai-global"
              />
            </div>

            <div className="p-4 rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">
                AI scoring uses advanced language models to analyze survey responses
                and provide insights. This can be enabled per-survey in survey settings.
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6" data-testid="card-notification-settings">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <Mail className="h-5 w-5 text-accent" />
            </div>
            <div>
              <h2 className="font-semibold">Email Notifications</h2>
              <p className="text-sm text-muted-foreground">Manage email preferences</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label>Enable Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive email alerts for new responses
                </p>
              </div>
              <Switch
                checked={emailNotifications}
                onCheckedChange={setEmailNotifications}
                data-testid="switch-email-notifications"
              />
            </div>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2" data-testid="card-smtp-settings">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-chart-3/10 flex items-center justify-center">
              <SettingsIcon className="h-5 w-5 text-chart-3" />
            </div>
            <div>
              <h2 className="font-semibold">Email Configuration (Optional)</h2>
              <p className="text-sm text-muted-foreground">
                Configure custom SMTP settings for email delivery
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <Label>SMTP Host</Label>
              <Input
                placeholder="smtp.example.com"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="mt-1.5"
                data-testid="input-smtp-host"
              />
            </div>
            <div>
              <Label>SMTP Port</Label>
              <Input
                placeholder="587"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                className="mt-1.5"
                data-testid="input-smtp-port"
              />
            </div>
            <div>
              <Label>SMTP User</Label>
              <Input
                placeholder="user@example.com"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="mt-1.5"
                data-testid="input-smtp-user"
              />
            </div>
          </div>

          <div className="mt-4 p-4 rounded-lg bg-muted/50">
            <div className="flex items-start gap-2">
              <Shield className="h-4 w-4 text-muted-foreground mt-0.5" />
              <p className="text-sm text-muted-foreground">
                SMTP password should be configured as an environment secret for security.
                Leave these fields empty to use the default email provider.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          data-testid="button-save-settings"
        >
          <Save className="h-4 w-4 mr-2" />
          {saveMutation.isPending ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}
