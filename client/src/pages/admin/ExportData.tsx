import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Download,
  FileSpreadsheet,
  Mail,
  Calendar,
  Users,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Survey } from "@shared/schema";

export default function ExportData() {
  const [selectedSurvey, setSelectedSurvey] = useState<string>("all");
  const [includeAiScores, setIncludeAiScores] = useState(true);
  const [includeTimestamps, setIncludeTimestamps] = useState(true);
  const { toast } = useToast();

  const { data: surveys, isLoading } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const params = new URLSearchParams({
        surveyId: selectedSurvey,
        includeAiScores: String(includeAiScores),
        includeTimestamps: String(includeTimestamps),
      });
      
      const response = await fetch(`/api/export/csv?${params}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Export failed");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `survey-responses-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
    onSuccess: () => {
      toast({
        title: "Export complete",
        description: "Your CSV file has been downloaded.",
      });
    },
    onError: () => {
      toast({
        title: "Export failed",
        description: "Failed to export data. Please try again.",
        variant: "destructive",
      });
    },
  });

  const selectedSurveyData = surveys?.find((s) => s.id === selectedSurvey);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Export Data</h1>
        <p className="text-muted-foreground">
          Download survey responses as CSV for backend processing and analysis.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="p-6" data-testid="card-export-options">
            <h2 className="font-semibold mb-6">Export Options</h2>

            <div className="space-y-6">
              <div>
                <Label>Select Survey</Label>
                <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
                  <SelectTrigger className="mt-1.5" data-testid="select-export-survey">
                    <SelectValue placeholder="Choose a survey" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Surveys</SelectItem>
                    {surveys?.map((survey) => (
                      <SelectItem key={survey.id} value={survey.id}>
                        {survey.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                <Label>Include in Export</Label>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="ai-scores"
                      checked={includeAiScores}
                      onCheckedChange={(checked) => setIncludeAiScores(checked as boolean)}
                      data-testid="checkbox-ai-scores"
                    />
                    <label
                      htmlFor="ai-scores"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      AI Scores & Analysis
                    </label>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="timestamps"
                      checked={includeTimestamps}
                      onCheckedChange={(checked) => setIncludeTimestamps(checked as boolean)}
                      data-testid="checkbox-timestamps"
                    />
                    <label
                      htmlFor="timestamps"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Timestamps
                    </label>
                  </div>
                </div>
              </div>

              <Button
                size="lg"
                className="w-full"
                onClick={() => exportMutation.mutate()}
                disabled={exportMutation.isPending}
                data-testid="button-export-csv"
              >
                <Download className="h-4 w-4 mr-2" />
                {exportMutation.isPending ? "Exporting..." : "Download CSV"}
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6" data-testid="card-export-info">
            <h2 className="font-semibold mb-4">Export Information</h2>
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">CSV Format</p>
                  <p className="text-muted-foreground">
                    Compatible with Excel, Google Sheets, and data analysis tools.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">All Responses</p>
                  <p className="text-muted-foreground">
                    Includes respondent info, answers, and optional AI scores.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">Timestamps</p>
                  <p className="text-muted-foreground">
                    Optional submission dates for time-based analysis.
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {isLoading ? (
            <Card className="p-6">
              <Skeleton className="h-4 w-24 mb-4" />
              <div className="space-y-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            </Card>
          ) : (
            <Card className="p-6" data-testid="card-available-surveys">
              <h2 className="font-semibold mb-4">Available Surveys</h2>
              <div className="space-y-2">
                {surveys?.map((survey) => (
                  <div
                    key={survey.id}
                    className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                      selectedSurvey === survey.id
                        ? "bg-primary/10 border border-primary/20"
                        : "bg-muted/50"
                    }`}
                    data-testid={`survey-option-${survey.id}`}
                  >
                    <span className="text-sm font-medium truncate">{survey.title}</span>
                    <Badge variant={survey.isActive ? "default" : "secondary"} className="ml-2 shrink-0">
                      {survey.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
