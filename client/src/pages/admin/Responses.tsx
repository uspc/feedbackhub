import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Users,
  Search,
  Eye,
  Brain,
  Calendar,
  Mail,
  Download,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Survey, SurveyResponse, Question, SurveySection } from "@shared/schema";

interface SurveyWithDetails extends Survey {
  sections?: (SurveySection & { questions?: Question[] })[];
  questions?: Question[];
}

interface ResponseWithSurvey extends SurveyResponse {
  survey?: Survey;
}

export default function Responses() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSurvey, setSelectedSurvey] = useState<string>("all");
  const [viewResponse, setViewResponse] = useState<ResponseWithSurvey | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleDownloadPdf = async (responseId: string) => {
    try {
      setDownloadingId(responseId);
      const response = await fetch(`/api/responses/${responseId}/pdf`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error("Failed to download PDF");
      }
      
      const blob = await response.blob();
      const contentDisposition = response.headers.get("Content-Disposition");
      let filename = "survey-response.pdf";
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match) filename = match[1];
      }
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Download Complete",
        description: "PDF report has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Could not download the PDF report.",
        variant: "destructive",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const { data: surveys } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const { data: responses, isLoading } = useQuery<ResponseWithSurvey[]>({
    queryKey: ["/api/responses", selectedSurvey],
  });

  // Fetch full survey details when viewing a response
  const { data: surveyDetails } = useQuery<SurveyWithDetails>({
    queryKey: ["/api/surveys", viewResponse?.surveyId],
    enabled: !!viewResponse?.surveyId,
  });

  // Build a map of questionId -> question for easy lookup
  const questionMap = useMemo(() => {
    const map: Record<string, Question> = {};
    if (surveyDetails) {
      // Get questions from sections
      surveyDetails.sections?.forEach((section) => {
        section.questions?.forEach((q) => {
          map[q.id] = q;
        });
      });
      // Get standalone questions
      surveyDetails.questions?.forEach((q) => {
        map[q.id] = q;
      });
    }
    return map;
  }, [surveyDetails]);

  const filteredResponses = responses?.filter((response) => {
    const matchesSearch =
      response.respondentEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      response.respondentName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSurvey = selectedSurvey === "all" || response.surveyId === selectedSurvey;
    return matchesSearch && matchesSurvey;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Responses</h1>
        <p className="text-muted-foreground">
          View and analyze survey responses from all your surveys.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by email or name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-responses"
          />
        </div>
        <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
          <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-filter-survey">
            <SelectValue placeholder="Filter by survey" />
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

      <Card data-testid="card-responses-table">
        {isLoading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-16" />
              </div>
            ))}
          </div>
        ) : filteredResponses && filteredResponses.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Respondent</TableHead>
                <TableHead>Survey</TableHead>
                <TableHead>Completed</TableHead>
                <TableHead>AI Score</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredResponses.map((response) => (
                <TableRow key={response.id} data-testid={`row-response-${response.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                        <Mail className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{response.respondentName || "Anonymous"}</p>
                        <p className="text-sm text-muted-foreground">{response.respondentEmail}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{response.survey?.title || "Unknown Survey"}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      {response.completedAt
                        ? new Date(response.completedAt).toLocaleDateString()
                        : "N/A"}
                    </div>
                  </TableCell>
                  <TableCell>
                    {response.aiScore !== null && response.aiScore !== undefined ? (
                      <div className="flex items-center gap-2">
                        <Brain className="h-4 w-4 text-primary" />
                        <span className="font-medium">{response.aiScore}/100</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">Not scored</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewResponse(response)}
                        data-testid={`button-view-${response.id}`}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadPdf(response.id)}
                        disabled={downloadingId === response.id}
                        data-testid={`button-download-pdf-${response.id}`}
                      >
                        <Download className="h-4 w-4 mr-1" />
                        {downloadingId === response.id ? "..." : "PDF"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-12">
            <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-semibold mb-2">No responses yet</h3>
            <p className="text-muted-foreground">
              {searchQuery || selectedSurvey !== "all"
                ? "No responses match your filters."
                : "Responses will appear here once people start completing your surveys."}
            </p>
          </div>
        )}
      </Card>

      <Dialog open={!!viewResponse} onOpenChange={() => setViewResponse(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Response Details</DialogTitle>
          </DialogHeader>
          {viewResponse && (
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-muted-foreground">Respondent</label>
                    <p className="font-medium">{viewResponse.respondentName || "Anonymous"}</p>
                    <p className="text-sm text-muted-foreground">{viewResponse.respondentEmail}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Completed</label>
                    <p className="font-medium">
                      {viewResponse.completedAt
                        ? new Date(viewResponse.completedAt).toLocaleString()
                        : "N/A"}
                    </p>
                  </div>
                </div>

                {viewResponse.aiScore !== null && viewResponse.aiScore !== undefined && (
                  <Card className="p-4 bg-primary/5 border-primary/20">
                    <div className="flex items-center gap-3 mb-2">
                      <Brain className="h-5 w-5 text-primary" />
                      <span className="font-semibold">AI Analysis</span>
                    </div>
                    <div className="flex items-baseline gap-2 mb-2">
                      <span className="text-3xl font-bold text-primary">{viewResponse.aiScore}</span>
                      <span className="text-muted-foreground">/100</span>
                    </div>
                    {viewResponse.aiAnalysis && (
                      <p className="text-sm text-muted-foreground">{viewResponse.aiAnalysis}</p>
                    )}
                  </Card>
                )}

                <div>
                  <h3 className="font-semibold mb-3">Answers</h3>
                  <div className="space-y-4">
                    {Object.entries(viewResponse.answers).map(([questionId, answer]) => {
                      const question = questionMap[questionId];
                      return (
                        <div key={questionId} className="p-4 rounded-lg bg-muted/50">
                          <label className="text-sm font-medium text-foreground block mb-2">
                            {question?.questionText || `Question ${questionId.slice(0, 8)}...`}
                          </label>
                          {question?.questionType === "matrix" && typeof answer === "object" && !Array.isArray(answer) ? (
                            <div className="space-y-2">
                              {Object.entries(answer as Record<string, string | string[]>).map(([key, value]) => {
                                // Parse matrix answer keys
                                const isRowAnswer = !key.includes("_");
                                let label = key;
                                
                                if (isRowAnswer) {
                                  // Radio/checkbox answer - key is row.id
                                  const row = question.matrixRows?.find((r: { id: string }) => r.id === key);
                                  label = row?.label || key;
                                } else {
                                  // Number/text answer - key is row.id_colIndex
                                  const [rowId, colIndex] = key.split("_");
                                  const row = question.matrixRows?.find((r: { id: string }) => r.id === rowId);
                                  const col = question.options?.[parseInt(colIndex)];
                                  label = `${row?.label || rowId} - ${col || `Col ${colIndex}`}`;
                                }
                                
                                return (
                                  <div key={key} className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2 text-sm">
                                    <span className="text-muted-foreground min-w-[120px]">{label}:</span>
                                    <span className="text-foreground">
                                      {Array.isArray(value) ? value.join(", ") : String(value)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap text-foreground">
                              {Array.isArray(answer) ? answer.join(", ") : String(answer)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
