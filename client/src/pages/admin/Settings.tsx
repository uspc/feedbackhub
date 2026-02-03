import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Cpu,
  RotateCcw,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface LLMConfig {
  model: string;
  maxTokens: number;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
}

interface LLMConfigResponse {
  config: LLMConfig;
  defaults: LLMConfig;
}

export default function Settings() {
  const [aiScoringGlobal, setAiScoringGlobal] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  
  // LLM Config state
  const [llmModel, setLlmModel] = useState("");
  const [llmMaxTokens, setLlmMaxTokens] = useState(4096);
  const [llmTemperature, setLlmTemperature] = useState(0.7);
  const [llmTopP, setLlmTopP] = useState(1.0);
  const [llmFrequencyPenalty, setLlmFrequencyPenalty] = useState(0);
  const [llmPresencePenalty, setLlmPresencePenalty] = useState(0);
  
  const { toast } = useToast();

  const { data: openaiStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/settings/openai-status"],
  });

  const { data: llmConfigData, isLoading: llmConfigLoading } = useQuery<LLMConfigResponse>({
    queryKey: ["/api/settings/llm-config"],
  });

  // Update local state when config is fetched
  useEffect(() => {
    if (llmConfigData?.config) {
      setLlmModel(llmConfigData.config.model);
      setLlmMaxTokens(llmConfigData.config.maxTokens);
      setLlmTemperature(llmConfigData.config.temperature);
      setLlmTopP(llmConfigData.config.topP);
      setLlmFrequencyPenalty(llmConfigData.config.frequencyPenalty);
      setLlmPresencePenalty(llmConfigData.config.presencePenalty);
    }
  }, [llmConfigData]);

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

  const saveLlmConfigMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/settings/llm-config", {
        model: llmModel,
        maxTokens: llmMaxTokens,
        temperature: llmTemperature,
        topP: llmTopP,
        frequencyPenalty: llmFrequencyPenalty,
        presencePenalty: llmPresencePenalty,
      });
    },
    onSuccess: () => {
      toast({
        title: "LLM Configuration saved",
        description: "Your LLM settings have been updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/llm-config"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save LLM configuration. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetLlmConfigMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/settings/llm-config/reset", {});
    },
    onSuccess: () => {
      toast({
        title: "LLM Configuration reset",
        description: "Settings have been restored to defaults.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/llm-config"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reset LLM configuration. Please try again.",
        variant: "destructive",
      });
    },
  });

  const defaults = llmConfigData?.defaults;
  const isModified = defaults && (
    llmModel !== defaults.model ||
    llmMaxTokens !== defaults.maxTokens ||
    llmTemperature !== defaults.temperature ||
    llmTopP !== defaults.topP ||
    llmFrequencyPenalty !== defaults.frequencyPenalty ||
    llmPresencePenalty !== defaults.presencePenalty
  );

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
                  Your API key is stored securely with encryption.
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

        <Card className="p-6 lg:col-span-2" data-testid="card-llm-config">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-chart-4/10 flex items-center justify-center">
              <Cpu className="h-5 w-5 text-chart-4" />
            </div>
            <div className="flex-1">
              <h2 className="font-semibold">LLM Configuration</h2>
              <p className="text-sm text-muted-foreground">
                Fine-tune the AI model parameters for analysis
              </p>
            </div>
            {isModified && (
              <Badge variant="secondary" className="gap-1">
                Custom
              </Badge>
            )}
          </div>

          {llmConfigLoading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              Loading configuration...
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label>Model</Label>
                  <Select value={llmModel} onValueChange={setLlmModel}>
                    <SelectTrigger className="mt-1.5" data-testid="select-llm-model">
                      <SelectValue placeholder="Select model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gpt-5">GPT-5 (Latest)</SelectItem>
                      <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                      <SelectItem value="gpt-4o-mini">GPT-4o Mini</SelectItem>
                      <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                      <SelectItem value="gpt-4">GPT-4</SelectItem>
                      <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Default: {defaults?.model || "gpt-5"}
                  </p>
                </div>

                <div>
                  <Label>Max Tokens</Label>
                  <Input
                    type="number"
                    min={100}
                    max={128000}
                    value={llmMaxTokens}
                    onChange={(e) => setLlmMaxTokens(parseInt(e.target.value) || 4096)}
                    className="mt-1.5"
                    data-testid="input-llm-max-tokens"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Default: {defaults?.maxTokens || 4096} (Range: 100 - 128,000)
                  </p>
                </div>
              </div>

              <Separator />

              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Temperature</Label>
                    <span className="text-sm font-mono text-muted-foreground">{llmTemperature.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[llmTemperature]}
                    onValueChange={([v]) => setLlmTemperature(v)}
                    min={0}
                    max={2}
                    step={0.1}
                    data-testid="slider-llm-temperature"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Controls randomness. Lower = more focused, higher = more creative.
                    Default: {defaults?.temperature || 0.7}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Top P</Label>
                    <span className="text-sm font-mono text-muted-foreground">{llmTopP.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[llmTopP]}
                    onValueChange={([v]) => setLlmTopP(v)}
                    min={0}
                    max={1}
                    step={0.05}
                    data-testid="slider-llm-top-p"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Nucleus sampling. Consider tokens with top_p probability mass.
                    Default: {defaults?.topP || 1.0}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Frequency Penalty</Label>
                    <span className="text-sm font-mono text-muted-foreground">{llmFrequencyPenalty.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[llmFrequencyPenalty]}
                    onValueChange={([v]) => setLlmFrequencyPenalty(v)}
                    min={0}
                    max={2}
                    step={0.1}
                    data-testid="slider-llm-frequency-penalty"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Reduces repetition of frequent tokens.
                    Default: {defaults?.frequencyPenalty || 0}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Presence Penalty</Label>
                    <span className="text-sm font-mono text-muted-foreground">{llmPresencePenalty.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[llmPresencePenalty]}
                    onValueChange={([v]) => setLlmPresencePenalty(v)}
                    min={0}
                    max={2}
                    step={0.1}
                    data-testid="slider-llm-presence-penalty"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Encourages discussing new topics.
                    Default: {defaults?.presencePenalty || 0}
                  </p>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => resetLlmConfigMutation.mutate()}
                  disabled={resetLlmConfigMutation.isPending}
                  data-testid="button-reset-llm-config"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {resetLlmConfigMutation.isPending ? "Resetting..." : "Reset to Defaults"}
                </Button>
                <Button
                  onClick={() => saveLlmConfigMutation.mutate()}
                  disabled={saveLlmConfigMutation.isPending}
                  data-testid="button-save-llm-config"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {saveLlmConfigMutation.isPending ? "Saving..." : "Save LLM Config"}
                </Button>
              </div>
            </div>
          )}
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

        <Card className="p-6" data-testid="card-smtp-settings">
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

          <div className="space-y-4">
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
            <div className="grid gap-4 grid-cols-2">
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

            <div className="p-4 rounded-lg bg-muted/50">
              <div className="flex items-start gap-2">
                <Shield className="h-4 w-4 text-muted-foreground mt-0.5" />
                <p className="text-sm text-muted-foreground">
                  SMTP password should be configured as an environment secret for security.
                  Leave these fields empty to use the default email provider.
                </p>
              </div>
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
          {saveMutation.isPending ? "Saving..." : "Save General Settings"}
        </Button>
      </div>
    </div>
  );
}
