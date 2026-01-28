import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ClipboardList,
  Search,
  MoreVertical,
  Edit,
  Copy,
  Trash2,
  Eye,
  Send,
  PlusCircle,
  Brain,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Survey } from "@shared/schema";

export default function SurveyList() {
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: surveys, isLoading } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/surveys/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/surveys"] });
      toast({
        title: "Survey deleted",
        description: "The survey has been successfully deleted.",
      });
      setDeleteId(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete survey. Please try again.",
        variant: "destructive",
      });
    },
  });

  const seedITOpsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/surveys/seed/it-operations");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/surveys"] });
      toast({
        title: "Sample Survey Created",
        description: "IT Operations Maturity Assessment survey has been created.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create sample survey. Please try again.",
        variant: "destructive",
      });
    },
  });

  const filteredSurveys = surveys?.filter((survey) =>
    survey.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Surveys</h1>
          <p className="text-muted-foreground">
            Manage your surveys and view responses.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => seedITOpsMutation.mutate()}
            disabled={seedITOpsMutation.isPending}
            data-testid="button-load-sample-survey"
          >
            <Brain className="h-4 w-4 mr-2" />
            {seedITOpsMutation.isPending ? "Loading..." : "Load IT Ops Assessment"}
          </Button>
          <Link href="/admin/surveys/new">
            <Button data-testid="button-create-survey">
              <PlusCircle className="h-4 w-4 mr-2" />
              Create Survey
            </Button>
          </Link>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search surveys..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          data-testid="input-search-surveys"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="p-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <Skeleton className="h-8 w-8 rounded" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-16 rounded-full" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : filteredSurveys && filteredSurveys.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredSurveys.map((survey) => (
            <Card
              key={survey.id}
              className="p-6 hover-elevate transition-all duration-300"
              data-testid={`card-survey-${survey.id}`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="h-10 w-10 rounded-lg gradient-primary flex items-center justify-center">
                    <ClipboardList className="h-5 w-5 text-white" />
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" data-testid={`button-menu-${survey.id}`}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <Link href={`/admin/surveys/${survey.id}`}>
                        <DropdownMenuItem data-testid={`menu-edit-${survey.id}`}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                      </Link>
                      <Link href={`/survey/${survey.id}`}>
                        <DropdownMenuItem data-testid={`menu-preview-${survey.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          Preview
                        </DropdownMenuItem>
                      </Link>
                      <Link href={`/admin/surveys/${survey.id}/distribute`}>
                        <DropdownMenuItem data-testid={`menu-distribute-${survey.id}`}>
                          <Send className="h-4 w-4 mr-2" />
                          Distribute
                        </DropdownMenuItem>
                      </Link>
                      <DropdownMenuItem data-testid={`menu-duplicate-${survey.id}`}>
                        <Copy className="h-4 w-4 mr-2" />
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setDeleteId(survey.id)}
                        data-testid={`menu-delete-${survey.id}`}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div>
                  <h3 className="font-semibold truncate">{survey.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                    {survey.description || "No description"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Badge variant={survey.isActive ? "default" : "secondary"}>
                    {survey.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {survey.aiScoringEnabled && (
                    <Badge variant="outline" className="gap-1">
                      <Brain className="h-3 w-3" />
                      AI Scoring
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-muted-foreground">
                  Created {new Date(survey.createdAt!).toLocaleDateString()}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12">
          <div className="text-center">
            <ClipboardList className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-semibold mb-2">No surveys found</h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery
                ? "No surveys match your search."
                : "Get started by creating your first survey."}
            </p>
            {!searchQuery && (
              <Link href="/admin/surveys/new">
                <Button data-testid="button-create-first-survey">
                  <PlusCircle className="h-4 w-4 mr-2" />
                  Create Survey
                </Button>
              </Link>
            )}
          </div>
        </Card>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Survey</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this survey? This action cannot be undone
              and all responses will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
