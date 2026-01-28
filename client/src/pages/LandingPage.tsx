import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  ClipboardList,
  BarChart3,
  Mail,
  Brain,
  Download,
  Users,
  Shield,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

const features = [
  {
    icon: ClipboardList,
    title: "Multi-Survey Management",
    description: "Create and manage multiple branded surveys with custom logos and introduction pages.",
  },
  {
    icon: Brain,
    title: "AI-Powered Scoring",
    description: "Optional AI integration to analyze responses and generate intelligent scoring insights.",
  },
  {
    icon: BarChart3,
    title: "Automated Reports",
    description: "Generate beautiful PDF reports with visual charts and comprehensive analysis.",
  },
  {
    icon: Mail,
    title: "Email Distribution",
    description: "Send survey invitations and reports directly to respondents via email.",
  },
  {
    icon: Download,
    title: "CSV Export",
    description: "Export all survey responses to CSV for advanced backend processing and analysis.",
  },
  {
    icon: Users,
    title: "Role-Based Access",
    description: "Elevated user controls for admin dashboard, survey management, and data exports.",
  },
];

const benefits = [
  "Custom branding for each survey",
  "Progress tracking for respondents",
  "Real-time response collection",
  "Secure data handling",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md gradient-primary flex items-center justify-center">
              <ClipboardList className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-semibold">SurveyPro</span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <a href="/api/login">
              <Button data-testid="button-login">
                Get Started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="container mx-auto px-4 py-20 lg:py-32">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <Sparkles className="h-4 w-4" />
                AI-Powered Insights Available
              </div>
              <h1 className="text-4xl lg:text-6xl font-bold tracking-tight leading-tight">
                Capture Feedback.
                <span className="block gradient-primary bg-clip-text text-transparent">
                  Drive Results.
                </span>
              </h1>
              <p className="text-lg text-muted-foreground max-w-lg">
                Create beautiful, branded surveys with automated reporting, AI-powered analysis,
                and seamless email distribution. Everything you need to gather meaningful feedback.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <a href="/api/login">
                  <Button size="lg" className="h-12 px-8" data-testid="button-hero-cta">
                    Start Free
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </a>
                <Button size="lg" variant="outline" className="h-12 px-8" data-testid="button-demo">
                  View Demo
                </Button>
              </div>
              <div className="flex flex-wrap gap-4 pt-4">
                {benefits.map((benefit) => (
                  <div key={benefit} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-accent" />
                    {benefit}
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="absolute inset-0 gradient-primary opacity-20 blur-3xl rounded-full" />
              <Card className="relative p-6 shadow-xl">
                <div className="space-y-4">
                  <div className="flex items-center gap-3 pb-4 border-b">
                    <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                      <Shield className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="font-medium">Customer Satisfaction Survey</div>
                      <div className="text-sm text-muted-foreground">5 min estimated</div>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-3 bg-muted rounded-full w-full" />
                    <div className="h-3 bg-muted rounded-full w-4/5" />
                    <div className="h-3 bg-muted rounded-full w-3/5" />
                  </div>
                  <div className="flex gap-2 pt-4">
                    <div className="h-8 flex-1 rounded-md bg-primary/20" />
                    <div className="h-8 w-24 rounded-md gradient-primary" />
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <section className="border-y bg-muted/30 py-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold mb-4">Everything You Need</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                A complete survey platform with powerful features for creating, distributing, and analyzing feedback.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => (
                <Card
                  key={feature.title}
                  className="p-6 hover-elevate transition-all duration-300"
                  data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <div className="h-12 w-12 rounded-lg gradient-primary flex items-center justify-center mb-4">
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm">{feature.description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-20">
          <div className="text-center space-y-6">
            <h2 className="text-3xl font-bold">Ready to Get Started?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Join organizations using SurveyPro to gather actionable feedback and make data-driven decisions.
            </p>
            <a href="/api/login">
              <Button size="lg" className="h-12 px-8" data-testid="button-cta-bottom">
                Create Your First Survey
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded gradient-primary flex items-center justify-center">
              <ClipboardList className="h-4 w-4 text-white" />
            </div>
            <span className="font-medium">SurveyPro</span>
          </div>
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} SurveyPro. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
