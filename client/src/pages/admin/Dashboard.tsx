import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClipboardList,
  Users,
  Mail,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import type { Survey, SurveyResponse } from "@shared/schema";

interface DashboardStats {
  totalSurveys: number;
  totalResponses: number;
  emailsSent: number;
  avgCompletionRate: number;
}

const mockChartData = [
  { name: "Jan", responses: 45 },
  { name: "Feb", responses: 52 },
  { name: "Mar", responses: 78 },
  { name: "Apr", responses: 95 },
  { name: "May", responses: 110 },
  { name: "Jun", responses: 128 },
];

const recentResponsesData = [
  { day: "Mon", count: 12 },
  { day: "Tue", count: 19 },
  { day: "Wed", count: 15 },
  { day: "Thu", count: 25 },
  { day: "Fri", count: 22 },
  { day: "Sat", count: 8 },
  { day: "Sun", count: 5 },
];

export default function Dashboard() {
  const { data: surveys, isLoading: surveysLoading } = useQuery<Survey[]>({
    queryKey: ["/api/surveys"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const isLoading = surveysLoading || statsLoading;

  const statCards = [
    {
      title: "Total Surveys",
      value: stats?.totalSurveys || surveys?.length || 0,
      icon: ClipboardList,
      change: "+12%",
      trend: "up",
      color: "bg-primary/10 text-primary",
    },
    {
      title: "Total Responses",
      value: stats?.totalResponses || 0,
      icon: Users,
      change: "+23%",
      trend: "up",
      color: "bg-accent/10 text-accent",
    },
    {
      title: "Emails Sent",
      value: stats?.emailsSent || 0,
      icon: Mail,
      change: "+8%",
      trend: "up",
      color: "bg-chart-3/10 text-chart-3",
    },
    {
      title: "Completion Rate",
      value: `${stats?.avgCompletionRate || 0}%`,
      icon: TrendingUp,
      change: "-2%",
      trend: "down",
      color: "bg-chart-4/10 text-chart-4",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your survey performance and recent activity.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title} className="p-6" data-testid={`card-stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{stat.title}</span>
                  <div className={`h-10 w-10 rounded-lg ${stat.color} flex items-center justify-center`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                </div>
                <div className="text-3xl font-bold">{stat.value}</div>
                <div className="flex items-center gap-1 text-sm">
                  {stat.trend === "up" ? (
                    <ArrowUpRight className="h-4 w-4 text-green-500" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-red-500" />
                  )}
                  <span className={stat.trend === "up" ? "text-green-500" : "text-red-500"}>
                    {stat.change}
                  </span>
                  <span className="text-muted-foreground">vs last month</span>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6" data-testid="card-response-chart">
          <h3 className="font-semibold mb-4">Response Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mockChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="responses" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6" data-testid="card-weekly-activity">
          <h3 className="font-semibold mb-4">Weekly Activity</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={recentResponsesData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="day" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--accent))" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-6" data-testid="card-recent-surveys">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Recent Surveys</h3>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-lg bg-muted/50">
                <Skeleton className="h-10 w-10 rounded" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-16" />
              </div>
            ))}
          </div>
        ) : surveys && surveys.length > 0 ? (
          <div className="space-y-3">
            {surveys.slice(0, 5).map((survey) => (
              <div
                key={survey.id}
                className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 hover-elevate cursor-pointer transition-colors"
                data-testid={`row-survey-${survey.id}`}
              >
                <div className="h-10 w-10 rounded-lg gradient-primary flex items-center justify-center">
                  <ClipboardList className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{survey.title}</p>
                  <p className="text-sm text-muted-foreground">
                    Created {new Date(survey.createdAt!).toLocaleDateString()}
                  </p>
                </div>
                <div className={`px-2 py-1 rounded text-xs font-medium ${
                  survey.isActive
                    ? "bg-green-500/10 text-green-600"
                    : "bg-muted text-muted-foreground"
                }`}>
                  {survey.isActive ? "Active" : "Inactive"}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <ClipboardList className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No surveys yet. Create your first survey!</p>
          </div>
        )}
      </Card>
    </div>
  );
}
