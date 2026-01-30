import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Brain,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileText,
  Users,
  Sparkles,
  Download,
  History,
  Eye,
  Trash2,
  Clock,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Survey, SurveyResponse, LLMAnalysis as LLMAnalysisType } from "@shared/schema";

interface LLMAnalysisResult {
  success: boolean;
  result?: string;
  error?: string;
  tokensUsed?: number;
}

const defaultPromptTemplates = [
  {
    name: "Summary Analysis",
    prompt: "Analyze the following survey responses and provide a comprehensive summary of the key findings, trends, and notable patterns.",
    instructions: "Focus on identifying common themes, sentiment trends, and actionable insights. Structure your response with clear sections.",
  },
  {
    name: "Sentiment Analysis",
    prompt: "Perform a detailed sentiment analysis on these survey responses.",
    instructions: "Rate overall sentiment (positive/neutral/negative), identify emotional patterns, and highlight any concerning or exceptionally positive feedback.",
  },
  {
    name: "Improvement Recommendations",
    prompt: "Based on these survey responses, what improvements or changes would you recommend?",
    instructions: "Provide specific, actionable recommendations prioritized by impact. Include both quick wins and longer-term strategic improvements.",
  },
  {
    name: "Custom",
    prompt: "",
    instructions: "",
  },
];

export default function LLMAnalysis() {
  const { toast } = useToast();
  const [selectedSurveyId, setSelectedSurveyId] = useState<string>("");
  const [selectedResponseIds, setSelectedResponseIds] = useState<string[]>([]);
  const [prompt, setPrompt] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);

  const { data: surveys, isLoading: surveysLoading } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const { data: responses, isLoading: responsesLoading } = useQuery<SurveyResponse[]>({
    queryKey: ["/api/responses", selectedSurveyId],
    enabled: !!selectedSurveyId,
  });

  // Fetch analysis history
  const { data: analysisHistory, isLoading: historyLoading } = useQuery<LLMAnalysisType[]>({
    queryKey: ["/api/llm/analyses"],
  });

  // State for viewing historical analysis
  const [viewingAnalysis, setViewingAnalysis] = useState<LLMAnalysisType | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const analysisMutation = useMutation({
    mutationFn: async (data: { surveyId: string; responseIds: string[]; prompt: string; instructions: string }) => {
      const res = await apiRequest("POST", "/api/llm/analyze", data);
      return res.json() as Promise<LLMAnalysisResult>;
    },
    onSuccess: (data) => {
      if (data.success && data.result) {
        setAnalysisResult(data.result);
        // Invalidate history cache to show new analysis
        queryClient.invalidateQueries({ queryKey: ["/api/llm/analyses"] });
        toast({
          title: "Analysis Complete",
          description: `Successfully analyzed ${selectedResponseIds.length} response(s).`,
        });
      } else {
        toast({
          title: "Analysis Failed",
          description: data.error || "Unknown error occurred",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Compute completed responses for filtering
  const completedResponses = responses?.filter((r) => r.status === "completed") || [];

  const handleTemplateChange = (templateName: string) => {
    setSelectedTemplate(templateName);
    const template = defaultPromptTemplates.find((t) => t.name === templateName);
    if (template) {
      setPrompt(template.prompt);
      setInstructions(template.instructions);
    }
  };

  const handleResponseToggle = (responseId: string) => {
    setSelectedResponseIds((prev) =>
      prev.includes(responseId)
        ? prev.filter((id) => id !== responseId)
        : [...prev, responseId]
    );
  };

  const handleSelectAll = () => {
    if (completedResponses.length > 0) {
      if (selectedResponseIds.length === completedResponses.length) {
        setSelectedResponseIds([]);
      } else {
        setSelectedResponseIds(completedResponses.map((r) => r.id));
      }
    }
  };

  // Clear selected responses when survey changes
  const handleSurveyChange = (surveyId: string) => {
    setSelectedSurveyId(surveyId);
    setSelectedResponseIds([]);
  };

  const handleRunAnalysis = () => {
    if (!selectedSurveyId || selectedResponseIds.length === 0 || !prompt) {
      toast({
        title: "Missing Information",
        description: "Please select a survey, at least one response, and enter a prompt.",
        variant: "destructive",
      });
      return;
    }

    analysisMutation.mutate({
      surveyId: selectedSurveyId,
      responseIds: selectedResponseIds,
      prompt,
      instructions,
    });
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportPDF = async () => {
    if (!analysisResult || !selectedSurveyId || !prompt) {
      toast({
        title: "Nothing to export",
        description: "Please run an analysis first before exporting.",
        variant: "destructive",
      });
      return;
    }

    setIsExporting(true);
    try {
      const response = await fetch("/api/llm/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          surveyId: selectedSurveyId,
          analysisResult,
          prompt,
          responseCount: selectedResponseIds.length,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate PDF");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `llm-analysis-${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "PDF Exported",
        description: "Your analysis report has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Export historical analysis as PDF
  const handleExportHistoricalPDF = async (analysis: LLMAnalysisType) => {
    setExportingId(analysis.id);
    try {
      const response = await fetch("/api/llm/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          surveyId: analysis.surveyId,
          analysisResult: analysis.result,
          prompt: analysis.prompt,
          responseCount: analysis.responseCount,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate PDF");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `llm-analysis-${analysis.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "PDF Exported",
        description: "Your analysis report has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExportingId(null);
    }
  };

  // Delete analysis mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/llm/analyses/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/llm/analyses"] });
      toast({
        title: "Analysis Deleted",
        description: "The analysis has been removed from history.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Get survey name by ID
  const getSurveyName = (surveyId: string) => {
    const survey = surveys?.find((s) => s.id === surveyId);
    return survey?.title || "Unknown Survey";
  };

  // Format date for display
  const formatDate = (dateStr: string | Date | null) => {
    if (!dateStr) return "Unknown";
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Brain className="h-8 w-8 text-primary" />
          LLM Analysis
        </h1>
        <p className="text-muted-foreground mt-1">
          Use AI to analyze survey responses with custom prompts and instructions
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Configuration
            </h2>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Survey</Label>
                {surveysLoading ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select
                    value={selectedSurveyId}
                    onValueChange={handleSurveyChange}
                  >
                    <SelectTrigger data-testid="select-survey">
                      <SelectValue placeholder="Choose a survey..." />
                    </SelectTrigger>
                    <SelectContent>
                      {surveys?.map((survey) => (
                        <SelectItem key={survey.id} value={survey.id}>
                          {survey.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Prompt Template</Label>
                <Select value={selectedTemplate} onValueChange={handleTemplateChange}>
                  <SelectTrigger data-testid="select-template">
                    <SelectValue placeholder="Choose a template or write custom..." />
                  </SelectTrigger>
                  <SelectContent>
                    {defaultPromptTemplates.map((template) => (
                      <SelectItem key={template.name} value={template.name}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="prompt">Prompt</Label>
                <Textarea
                  id="prompt"
                  placeholder="Enter your prompt for the LLM..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  data-testid="input-prompt"
                />
                <p className="text-xs text-muted-foreground">
                  This is the main question or task for the AI to perform.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="instructions">Additional Instructions</Label>
                <Textarea
                  id="instructions"
                  placeholder="Optional: Add specific instructions for how the AI should format or structure its response..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  rows={3}
                  data-testid="input-instructions"
                />
                <p className="text-xs text-muted-foreground">
                  Guide the AI on output format, focus areas, or constraints.
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-5 w-5" />
                Select Responses
              </h2>
              {completedResponses.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                  data-testid="button-select-all"
                >
                  {selectedResponseIds.length === completedResponses.length
                    ? "Deselect All"
                    : "Select All"}
                </Button>
              )}
            </div>

            {!selectedSurveyId ? (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Select a survey to view responses</p>
              </div>
            ) : responsesLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : completedResponses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No completed responses for this survey</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {completedResponses.map((response) => (
                  <div
                    key={response.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover-elevate ${
                      selectedResponseIds.includes(response.id)
                        ? "border-primary bg-primary/5"
                        : ""
                    }`}
                    onClick={() => handleResponseToggle(response.id)}
                    data-testid={`response-item-${response.id}`}
                  >
                    <Checkbox
                      checked={selectedResponseIds.includes(response.id)}
                      onCheckedChange={() => handleResponseToggle(response.id)}
                      data-testid={`checkbox-response-${response.id}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {response.respondentEmail}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {response.respondentName || "Anonymous"} •{" "}
                        {response.completedAt ? new Date(response.completedAt).toLocaleDateString() : "N/A"}
                      </p>
                    </div>
                    {response.aiScore && (
                      <Badge variant="secondary">
                        Score: {response.aiScore}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}

            {selectedResponseIds.length > 0 && (
              <p className="text-sm text-muted-foreground mt-3">
                {selectedResponseIds.length} response(s) selected
              </p>
            )}
          </Card>

          <Button
            onClick={handleRunAnalysis}
            disabled={
              analysisMutation.isPending ||
              !selectedSurveyId ||
              selectedResponseIds.length === 0 ||
              !prompt
            }
            className="w-full"
            size="lg"
            data-testid="button-run-analysis"
          >
            {analysisMutation.isPending ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5 mr-2" />
                Run Analysis
              </>
            )}
          </Button>
        </div>

        <div className="space-y-6">
          <Card className="p-6 min-h-[600px]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Analysis Result
              </h2>
              {analysisResult && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportPDF}
                  disabled={isExporting}
                  data-testid="button-export-pdf"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  Export PDF
                </Button>
              )}
            </div>

            {analysisMutation.isPending ? (
              <div className="flex flex-col items-center justify-center py-16">
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Analyzing responses...</p>
                <p className="text-xs text-muted-foreground mt-1">
                  This may take a moment depending on the amount of data
                </p>
              </div>
            ) : analysisResult ? (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <div className="whitespace-pre-wrap bg-muted/30 rounded-lg p-4 text-sm">
                  {analysisResult}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Brain className="h-16 w-16 text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">
                  Configure your analysis and click "Run Analysis" to see results
                </p>
                <p className="text-xs text-muted-foreground mt-2 max-w-md">
                  Select a survey, choose responses to analyze, and provide a prompt
                  describing what insights you're looking for.
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Analysis History Section */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <History className="h-5 w-5" />
          Analysis History
        </h2>

        {historyLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : analysisHistory && analysisHistory.length > 0 ? (
          <div className="space-y-3">
            {analysisHistory.map((analysis) => (
              <div
                key={analysis.id}
                className="border rounded-lg p-4 hover-elevate"
                data-testid={`analysis-history-item-${analysis.id}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge variant="secondary" className="text-xs">
                        <FileText className="h-3 w-3 mr-1" />
                        {getSurveyName(analysis.surveyId)}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        <Users className="h-3 w-3 mr-1" />
                        {analysis.responseCount} responses
                      </Badge>
                      {analysis.tokensUsed && (
                        <Badge variant="outline" className="text-xs">
                          <Sparkles className="h-3 w-3 mr-1" />
                          {analysis.tokensUsed.toLocaleString()} tokens
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-1">
                      {analysis.prompt}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(analysis.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setViewingAnalysis(analysis)}
                      data-testid={`button-view-analysis-${analysis.id}`}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleExportHistoricalPDF(analysis)}
                      disabled={exportingId === analysis.id}
                      data-testid={`button-download-analysis-${analysis.id}`}
                    >
                      {exportingId === analysis.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(analysis.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-analysis-${analysis.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <History className="h-12 w-12 text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">No analysis history yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Run your first analysis to see it here
            </p>
          </div>
        )}
      </Card>

      {/* View Analysis Dialog */}
      <Dialog open={!!viewingAnalysis} onOpenChange={() => setViewingAnalysis(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Analysis Details
            </DialogTitle>
          </DialogHeader>
          {viewingAnalysis && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  <FileText className="h-3 w-3 mr-1" />
                  {getSurveyName(viewingAnalysis.surveyId)}
                </Badge>
                <Badge variant="outline">
                  <Users className="h-3 w-3 mr-1" />
                  {viewingAnalysis.responseCount} responses
                </Badge>
                <Badge variant="outline">
                  <Clock className="h-3 w-3 mr-1" />
                  {formatDate(viewingAnalysis.createdAt)}
                </Badge>
              </div>

              <div>
                <Label className="text-sm font-medium">Prompt</Label>
                <p className="text-sm text-muted-foreground mt-1 bg-muted/30 rounded-lg p-3">
                  {viewingAnalysis.prompt}
                </p>
              </div>

              {viewingAnalysis.instructions && (
                <div>
                  <Label className="text-sm font-medium">Instructions</Label>
                  <p className="text-sm text-muted-foreground mt-1 bg-muted/30 rounded-lg p-3">
                    {viewingAnalysis.instructions}
                  </p>
                </div>
              )}

              <Separator />

              <div>
                <Label className="text-sm font-medium">Result</Label>
                <div className="whitespace-pre-wrap bg-muted/30 rounded-lg p-4 text-sm mt-1 max-h-[400px] overflow-y-auto">
                  {viewingAnalysis.result}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleExportHistoricalPDF(viewingAnalysis)}
                  disabled={exportingId === viewingAnalysis.id}
                >
                  {exportingId === viewingAnalysis.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  Export PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
