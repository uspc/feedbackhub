import { Link, useParams } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Mail,
  Download,
  Home,
} from "lucide-react";

export default function SurveySuccess() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 text-center" data-testid="card-survey-success">
        <div className="h-20 w-20 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="h-10 w-10 text-green-500" />
        </div>

        <h1 className="text-2xl font-bold mb-2">Thank You!</h1>
        <p className="text-muted-foreground mb-6">
          Your response has been submitted successfully. We appreciate your valuable feedback.
        </p>

        <div className="space-y-4">
          <Card className="p-4 bg-muted/50 text-left">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Report Delivery</p>
                <p className="text-xs text-muted-foreground">
                  A personalized report based on your responses will be sent to your email shortly.
                </p>
              </div>
            </div>
          </Card>

          <div className="flex flex-col gap-2">
            <Link href="/">
              <Button variant="outline" className="w-full" data-testid="button-return-home">
                <Home className="h-4 w-4 mr-2" />
                Return to Home
              </Button>
            </Link>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mt-8">
          If you have any questions, please contact the survey administrator.
        </p>
      </Card>
    </div>
  );
}
