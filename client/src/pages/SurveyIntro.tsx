import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useLocation, useSearch } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Clock,
  ClipboardList,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import type { SurveyWithQuestions } from "@shared/schema";

export default function SurveyIntro() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  
  // Preserve token when navigating to respond page
  const urlParams = new URLSearchParams(searchString);
  const token = urlParams.get("token");

  const { data: survey, isLoading, error } = useQuery<SurveyWithQuestions>({
    queryKey: ["/api/surveys", id, "public"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl p-8">
          <div className="text-center space-y-4">
            <Skeleton className="h-16 w-16 rounded-lg mx-auto" />
            <Skeleton className="h-8 w-64 mx-auto" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4 mx-auto" />
            <Skeleton className="h-12 w-48 mx-auto mt-6" />
          </div>
        </Card>
      </div>
    );
  }

  if (error || !survey) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h1 className="text-xl font-bold mb-2">Survey Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This survey may have been removed or the link is invalid.
          </p>
          <Link href="/">
            <Button variant="outline">Return Home</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!survey.isActive) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-xl font-bold mb-2">Survey Closed</h1>
          <p className="text-muted-foreground mb-6">
            This survey is no longer accepting responses.
          </p>
          <Link href="/">
            <Button variant="outline">Return Home</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl overflow-hidden" data-testid="card-survey-intro">
        {survey.logoUrl && (
          <div className="p-6 bg-muted/30 border-b flex justify-center">
            <img
              src={survey.logoUrl}
              alt="Company logo"
              className="h-16 object-contain"
              data-testid="img-survey-logo"
            />
          </div>
        )}

        <div className="p-8 text-center">
          <div className="h-16 w-16 rounded-xl gradient-primary flex items-center justify-center mx-auto mb-6">
            <ClipboardList className="h-8 w-8 text-white" />
          </div>

          <h1 className="text-2xl lg:text-3xl font-bold mb-4" data-testid="text-intro-title">
            {survey.introductionTitle || survey.title}
          </h1>

          {survey.introductionText && (
            <p
              className="text-muted-foreground mb-6 max-w-lg mx-auto leading-relaxed"
              data-testid="text-intro-description"
            >
              {survey.introductionText}
            </p>
          )}

          {!survey.introductionText && survey.description && (
            <p className="text-muted-foreground mb-6 max-w-lg mx-auto leading-relaxed">
              {survey.description}
            </p>
          )}

          <div className="flex items-center justify-center gap-6 mb-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span>~{survey.estimatedTime || 5} min</span>
            </div>
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              <span>{survey.questions?.length || 0} questions</span>
            </div>
          </div>

          <Button
            size="lg"
            className="px-8"
            onClick={() => setLocation(`/survey/${id}/respond${token ? `?token=${token}` : ''}`)}
            data-testid="button-start-survey"
          >
            Start Survey
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>

          <p className="text-xs text-muted-foreground mt-6">
            Your responses will be kept confidential and used to improve our services.
          </p>
        </div>
      </Card>
    </div>
  );
}
