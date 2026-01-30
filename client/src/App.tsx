import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/LandingPage";
import AdminLayout from "@/pages/AdminLayout";
import Dashboard from "@/pages/admin/Dashboard";
import SurveyList from "@/pages/admin/SurveyList";
import SurveyEditor from "@/pages/admin/SurveyEditor";
import Responses from "@/pages/admin/Responses";
import EmailDistribution from "@/pages/admin/EmailDistribution";
import ExportData from "@/pages/admin/ExportData";
import LLMAnalysis from "@/pages/admin/LLMAnalysis";
import Settings from "@/pages/admin/Settings";
import SurveyIntro from "@/pages/SurveyIntro";
import SurveyForm from "@/pages/SurveyForm";
import SurveySuccess from "@/pages/SurveySuccess";

function HomePage() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <AdminLayout>
        <Dashboard />
      </AdminLayout>
    );
  }

  return <LandingPage />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      
      <Route path="/admin">
        <AdminLayout>
          <Dashboard />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/surveys">
        <AdminLayout>
          <SurveyList />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/surveys/new">
        <AdminLayout>
          <SurveyEditor />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/surveys/:id">
        <AdminLayout>
          <SurveyEditor />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/surveys/:id/distribute">
        <AdminLayout>
          <EmailDistribution />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/responses">
        <AdminLayout>
          <Responses />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/email">
        <AdminLayout>
          <EmailDistribution />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/export">
        <AdminLayout>
          <ExportData />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/llm">
        <AdminLayout>
          <LLMAnalysis />
        </AdminLayout>
      </Route>
      
      <Route path="/admin/settings">
        <AdminLayout>
          <Settings />
        </AdminLayout>
      </Route>
      
      <Route path="/survey/:id" component={SurveyIntro} />
      <Route path="/survey/:id/respond" component={SurveyForm} />
      <Route path="/survey/:id/success" component={SurveySuccess} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
