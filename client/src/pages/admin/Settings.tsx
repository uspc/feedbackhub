import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Brain,
  Mail,
  Shield,
  Settings as SettingsIcon,
  Save,
  Key,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Settings() {
  const [aiScoringGlobal, setAiScoringGlobal] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  const { toast } = useToast();

  const { data: openaiStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/settings/openai-status"],
  });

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

  const saveOpenaiKeyMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/settings/openai-key", {
        apiKey: openaiKey,
      });
    },
    onSuccess: () => {
      toast({
        title: "OpenAI API Key saved",
        description: "Your API key has been securely stored.",
      });
      setOpenaiKey("");
      queryClient.invalidateQueries({ queryKey: ["/api/settings/openai-status"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save API key. Please try again.",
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

        <Card className="p-6" data-testid="card-openai-settings">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-chart-2/10 flex items-center justify-center">
              <Key className="h-5 w-5 text-chart-2" />
            </div>
            <div className="flex-1">
              <h2 className="font-semibold">OpenAI API Key</h2>
              <p className="text-sm text-muted-foreground">Required for LLM Analysis features</p>
            </div>
            {openaiStatus?.configured ? (
              <Badge variant="secondary" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Configured
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1 text-muted-foreground">
                <XCircle className="h-3 w-3" />
                Not Set
              </Badge>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <Label>API Key</Label>
              <div className="flex gap-2 mt-1.5">
                <div className="relative flex-1">
                  <Input
                    type={showOpenaiKey ? "text" : "password"}
                    placeholder={openaiStatus?.configured ? "••••••••••••••••" : "sk-..."}
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    data-testid="input-openai-key"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full"
                    onClick={() => setShowOpenaiKey(!showOpenaiKey)}
                    data-testid="button-toggle-openai-visibility"
                  >
                    {showOpenaiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <Button
                  onClick={() => saveOpenaiKeyMutation.mutate()}
                  disabled={!openaiKey || saveOpenaiKeyMutation.isPending}
                  data-testid="button-save-openai-key"
                >
                  {saveOpenaiKeyMutation.isPending ? "Saving..." : "Save Key"}
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-muted/50">
              <div className="flex items-start gap-2">
                <Shield className="h-4 w-4 text-muted-foreground mt-0.5" />
                <p className="text-sm text-muted-foreground">
                  Your API key is stored securely as an environment secret.
                  Get your API key from{" "}
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    OpenAI's dashboard
                  </a>.
                </p>
              </div>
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
