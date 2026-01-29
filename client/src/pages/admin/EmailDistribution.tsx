import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  Mail,
  Upload,
  Send,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  PlusCircle,
  Trash2,
  X,
  Link2,
  Copy,
  ExternalLink,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Survey, EmailInvitation } from "@shared/schema";

interface InvitationWithUrl extends EmailInvitation {
  url?: string;
}

export default function EmailDistribution() {
  const [selectedSurvey, setSelectedSurvey] = useState<string>("");
  const [emails, setEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { data: surveys, isLoading: surveysLoading } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const { data: invitations, isLoading: invitationsLoading } = useQuery<InvitationWithUrl[]>({
    queryKey: ["/api/invitations", selectedSurvey],
    enabled: !!selectedSurvey,
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/invitations/send", {
        surveyId: selectedSurvey,
        emails,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invitations", selectedSurvey] });
      toast({
        title: "Invitations sent",
        description: `Successfully sent ${emails.length} invitation(s).`,
      });
      setEmails([]);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send invitations. Please try again.",
        variant: "destructive",
      });
    },
  });

  const generateLinksMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/invitations/generate-links", {
        surveyId: selectedSurvey,
        emails,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invitations", selectedSurvey] });
      toast({
        title: "Links generated",
        description: `Successfully generated ${emails.length} unique link(s). You can now copy and share them.`,
      });
      setEmails([]);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate links. Please try again.",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: "Link copied to clipboard.",
      });
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Please select and copy the link manually.",
        variant: "destructive",
      });
    }
  };

  const getSurveyUrl = (invitation: InvitationWithUrl) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/survey/${invitation.surveyId}?token=${invitation.uniqueToken}`;
  };

  const addEmail = () => {
    const email = emailInput.trim().toLowerCase();
    if (email && !emails.includes(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmails([...emails, email]);
      setEmailInput("");
    }
  };

  const removeEmail = (email: string) => {
    setEmails(emails.filter((e) => e !== email));
  };

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/);
      const newEmails: string[] = [];

      lines.forEach((line) => {
        const parts = line.split(",");
        parts.forEach((part) => {
          const email = part.trim().toLowerCase();
          if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !emails.includes(email)) {
            newEmails.push(email);
          }
        });
      });

      setEmails([...emails, ...newEmails]);
      toast({
        title: "CSV imported",
        description: `Added ${newEmails.length} email(s) from CSV.`,
      });
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "sent":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "failed":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "link_only":
        return <Link2 className="h-4 w-4 text-blue-500" />;
      default:
        return <Clock className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "sent":
        return <Badge variant="default" className="bg-green-500">Sent</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      case "link_only":
        return <Badge variant="default" className="bg-blue-500">Link Only</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Email Distribution</h1>
        <p className="text-muted-foreground">
          Send survey invitations to respondents via email.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6" data-testid="card-send-invitations">
          <h2 className="font-semibold mb-4">Send Invitations</h2>

          <div className="space-y-4">
            <div>
              <Label>Select Survey</Label>
              <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
                <SelectTrigger className="mt-1.5" data-testid="select-survey">
                  <SelectValue placeholder="Choose a survey" />
                </SelectTrigger>
                <SelectContent>
                  {surveys?.filter((s) => s.isActive).map((survey) => (
                    <SelectItem key={survey.id} value={survey.id}>
                      {survey.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Add Email Addresses</Label>
              <div className="flex gap-2 mt-1.5">
                <Input
                  type="email"
                  placeholder="email@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addEmail())}
                  data-testid="input-add-email"
                />
                <Button type="button" variant="outline" onClick={addEmail} data-testid="button-add-email">
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <Label>Or Upload CSV</Label>
              <div className="mt-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCSVUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="button-upload-csv"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Import from CSV
                </Button>
              </div>
            </div>

            {emails.length > 0 && (
              <div>
                <Label>Recipients ({emails.length})</Label>
                <div className="flex flex-wrap gap-2 mt-2 p-3 bg-muted/50 rounded-lg max-h-40 overflow-y-auto">
                  {emails.map((email) => (
                    <Badge key={email} variant="secondary" className="gap-1">
                      {email}
                      <button
                        onClick={() => removeEmail(email)}
                        className="hover:text-destructive"
                        data-testid={`button-remove-email-${email}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                className="flex-1"
                disabled={!selectedSurvey || emails.length === 0 || sendMutation.isPending || generateLinksMutation.isPending}
                onClick={() => sendMutation.mutate()}
                data-testid="button-send-invitations"
              >
                <Send className="h-4 w-4 mr-2" />
                {sendMutation.isPending ? "Sending..." : "Send Emails"}
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={!selectedSurvey || emails.length === 0 || sendMutation.isPending || generateLinksMutation.isPending}
                onClick={() => generateLinksMutation.mutate()}
                data-testid="button-generate-links"
              >
                <Link2 className="h-4 w-4 mr-2" />
                {generateLinksMutation.isPending ? "Generating..." : "Generate Links"}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-6" data-testid="card-invitation-history">
          <h2 className="font-semibold mb-4">Invitation History</h2>

          {!selectedSurvey ? (
            <div className="text-center py-8 text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Select a survey to view invitation history.</p>
            </div>
          ) : invitationsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-6 w-16" />
                </div>
              ))}
            </div>
          ) : invitations && invitations.length > 0 ? (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {invitations.map((invitation) => (
                <div
                  key={invitation.id}
                  className="p-3 rounded-lg bg-muted/50"
                  data-testid={`row-invitation-${invitation.id}`}
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon(invitation.status || "pending")}
                    <span className="flex-1 text-sm truncate">{invitation.email}</span>
                    {getStatusBadge(invitation.status || "pending")}
                  </div>
                  {invitation.uniqueToken && (
                    <div className="mt-2 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 text-xs text-muted-foreground bg-background rounded px-2 py-1 truncate font-mono">
                          {getSurveyUrl(invitation)}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(getSurveyUrl(invitation))}
                          data-testid={`button-copy-link-${invitation.id}`}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(getSurveyUrl(invitation), "_blank")}
                          data-testid={`button-open-link-${invitation.id}`}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </div>
                      {invitation.pin && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">PIN:</span>
                          <Badge variant="outline" className="font-mono text-sm tracking-wider">
                            {invitation.pin}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard(invitation.pin!)}
                            data-testid={`button-copy-pin-${invitation.id}`}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No invitations sent for this survey yet.</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
