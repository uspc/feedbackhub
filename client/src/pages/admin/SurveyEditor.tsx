import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Save,
  PlusCircle,
  Trash2,
  GripVertical,
  Brain,
  Clock,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LogoUploader } from "@/components/LogoUploader";
import type { Survey, Question, QuestionType } from "@shared/schema";

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: "text", label: "Short Text" },
  { value: "textarea", label: "Long Text" },
  { value: "rating", label: "Rating (1-5)" },
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "checkbox", label: "Checkboxes" },
];

const surveyFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  introductionTitle: z.string().optional(),
  introductionText: z.string().optional(),
  estimatedTime: z.number().min(1).max(120).default(5),
  logoUrl: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  aiScoringEnabled: z.boolean().default(false),
  questions: z.array(z.object({
    id: z.string().optional(),
    questionText: z.string().min(1, "Question text is required"),
    questionType: z.enum(["text", "textarea", "rating", "multiple_choice", "checkbox"]),
    options: z.array(z.string()).optional(),
    isRequired: z.boolean().default(true),
    orderIndex: z.number(),
  })),
});

type SurveyFormValues = z.infer<typeof surveyFormSchema>;

export default function SurveyEditor() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const isEditing = !!id && id !== "new";

  const { data: survey, isLoading } = useQuery<Survey & { questions: Question[] }>({
    queryKey: ["/api/surveys", id],
    enabled: isEditing,
  });

  const form = useForm<SurveyFormValues>({
    resolver: zodResolver(surveyFormSchema),
    defaultValues: {
      title: "",
      description: "",
      introductionTitle: "",
      introductionText: "",
      estimatedTime: 5,
      logoUrl: null,
      isActive: true,
      aiScoringEnabled: false,
      questions: [],
    },
  });

  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "questions",
  });

  useEffect(() => {
    if (survey) {
      form.reset({
        title: survey.title,
        description: survey.description || "",
        introductionTitle: survey.introductionTitle || "",
        introductionText: survey.introductionText || "",
        estimatedTime: survey.estimatedTime || 5,
        logoUrl: survey.logoUrl,
        isActive: survey.isActive ?? true,
        aiScoringEnabled: survey.aiScoringEnabled ?? false,
        questions: survey.questions?.map((q, i) => ({
          id: q.id,
          questionText: q.questionText,
          questionType: q.questionType,
          options: q.options || [],
          isRequired: q.isRequired ?? true,
          orderIndex: i,
        })) || [],
      });
    }
  }, [survey, form]);

  const saveMutation = useMutation({
    mutationFn: async (values: SurveyFormValues) => {
      if (isEditing) {
        return apiRequest("PATCH", `/api/surveys/${id}`, values);
      } else {
        return apiRequest("POST", "/api/surveys", values);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/surveys"] });
      toast({
        title: isEditing ? "Survey updated" : "Survey created",
        description: isEditing
          ? "Your changes have been saved."
          : "Your new survey has been created.",
      });
      if (!isEditing && data?.id) {
        setLocation(`/admin/surveys/${data.id}`);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save survey. Please try again.",
        variant: "destructive",
      });
    },
  });

  const addQuestion = () => {
    append({
      questionText: "",
      questionType: "text",
      options: [],
      isRequired: true,
      orderIndex: fields.length,
    });
  };

  const onSubmit = (values: SurveyFormValues) => {
    saveMutation.mutate(values);
  };

  if (isLoading && isEditing) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card className="p-6">
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-1/2" />
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/admin/surveys")}
          data-testid="button-back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">
            {isEditing ? "Edit Survey" : "Create Survey"}
          </h1>
          <p className="text-muted-foreground">
            {isEditing
              ? "Modify your survey settings and questions."
              : "Set up your new survey with custom branding and questions."}
          </p>
        </div>
        <Button
          onClick={form.handleSubmit(onSubmit)}
          disabled={saveMutation.isPending}
          data-testid="button-save-survey"
        >
          <Save className="h-4 w-4 mr-2" />
          {saveMutation.isPending ? "Saving..." : "Save Survey"}
        </Button>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-6">
                <h2 className="font-semibold mb-4">Basic Information</h2>
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Survey Title</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Customer Satisfaction Survey"
                            {...field}
                            data-testid="input-survey-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="A brief description of your survey..."
                            {...field}
                            data-testid="textarea-survey-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="font-semibold mb-4">Introduction Page</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Customize the welcome page that respondents see before starting the survey.
                </p>
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="introductionTitle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Welcome Title</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Welcome to Our Survey"
                            {...field}
                            data-testid="input-intro-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="introductionText"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Welcome Message</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Explain what the survey is about and how the feedback will be used..."
                            className="min-h-[120px]"
                            {...field}
                            data-testid="textarea-intro-text"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="estimatedTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estimated Time (minutes)</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <Input
                              type="number"
                              min={1}
                              max={120}
                              {...field}
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 5)}
                              className="w-24"
                              data-testid="input-estimated-time"
                            />
                            <span className="text-sm text-muted-foreground">minutes</span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold">Questions</h2>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addQuestion}
                    data-testid="button-add-question"
                  >
                    <PlusCircle className="h-4 w-4 mr-2" />
                    Add Question
                  </Button>
                </div>

                {fields.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground mb-4">
                      No questions yet. Add your first question.
                    </p>
                    <Button type="button" variant="outline" onClick={addQuestion}>
                      <PlusCircle className="h-4 w-4 mr-2" />
                      Add Question
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {fields.map((field, index) => (
                      <Card
                        key={field.id}
                        className="p-4 border-l-4 border-l-primary"
                        data-testid={`card-question-${index}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="pt-2 cursor-move">
                            <GripVertical className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div className="flex-1 space-y-4">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span className="font-medium">Question {index + 1}</span>
                            </div>
                            <FormField
                              control={form.control}
                              name={`questions.${index}.questionText`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <Input
                                      placeholder="Enter your question..."
                                      {...field}
                                      data-testid={`input-question-text-${index}`}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <div className="grid grid-cols-2 gap-4">
                              <FormField
                                control={form.control}
                                name={`questions.${index}.questionType`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Question Type</FormLabel>
                                    <Select
                                      onValueChange={field.onChange}
                                      value={field.value}
                                    >
                                      <FormControl>
                                        <SelectTrigger data-testid={`select-question-type-${index}`}>
                                          <SelectValue placeholder="Select type" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        {questionTypes.map((type) => (
                                          <SelectItem key={type.value} value={type.value}>
                                            {type.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`questions.${index}.isRequired`}
                                render={({ field }) => (
                                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 mt-5">
                                    <div className="space-y-0.5">
                                      <FormLabel className="text-xs">Required</FormLabel>
                                    </div>
                                    <FormControl>
                                      <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                        data-testid={`switch-required-${index}`}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </div>

                            {(form.watch(`questions.${index}.questionType`) === "multiple_choice" ||
                              form.watch(`questions.${index}.questionType`) === "checkbox") && (
                              <FormField
                                control={form.control}
                                name={`questions.${index}.options`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Options (one per line)</FormLabel>
                                    <FormControl>
                                      <Textarea
                                        placeholder="Option 1&#10;Option 2&#10;Option 3"
                                        value={(field.value || []).join("\n")}
                                        onChange={(e) => {
                                          const options = e.target.value.split("\n").filter(Boolean);
                                          field.onChange(options);
                                        }}
                                        data-testid={`textarea-options-${index}`}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(index)}
                            data-testid={`button-delete-question-${index}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="space-y-6">
              <FormField
                control={form.control}
                name="logoUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <LogoUploader
                        currentLogo={field.value}
                        onLogoChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Card className="p-6">
                <h2 className="font-semibold mb-4">Settings</h2>
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel>Active</FormLabel>
                          <FormDescription className="text-xs">
                            Survey is open for responses
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-active"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="aiScoringEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="flex items-center gap-2">
                            <Brain className="h-4 w-4 text-primary" />
                            AI Scoring
                          </FormLabel>
                          <FormDescription className="text-xs">
                            Analyze responses with AI
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-ai-scoring"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
