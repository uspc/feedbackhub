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
  FolderPlus,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LogoUploader } from "@/components/LogoUploader";
import type { Survey, Question, QuestionType, SurveySection, SectionWithQuestions } from "@shared/schema";

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: "text", label: "Short Text" },
  { value: "textarea", label: "Long Text" },
  { value: "number", label: "Number" },
  { value: "rating", label: "Rating (1-5)" },
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "checkbox", label: "Checkboxes" },
  { value: "yes_no", label: "Yes/No" },
  { value: "yes_no_partial", label: "Yes/No/Partial" },
  { value: "matrix", label: "Matrix/Grid" },
];

const matrixRowSchema = z.object({
  id: z.string(),
  label: z.string(),
});

const questionSchema = z.object({
  id: z.string().optional(),
  questionText: z.string().min(1, "Question text is required"),
  helpText: z.string().optional(),
  questionType: z.enum(["text", "textarea", "number", "rating", "multiple_choice", "checkbox", "yes_no", "yes_no_partial", "matrix"]),
  options: z.array(z.string()).optional(),
  matrixRows: z.array(matrixRowSchema).optional(),
  allowOther: z.boolean().optional(),
  hasFollowUp: z.boolean().optional(),
  followUpTrigger: z.string().optional(),
  followUpLabel: z.string().optional(),
  isRequired: z.boolean().default(true),
  orderIndex: z.number(),
});

const sectionSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Section title is required"),
  description: z.string().optional(),
  orderIndex: z.number(),
  questions: z.array(questionSchema),
});

const surveyFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  introductionTitle: z.string().optional(),
  introductionText: z.string().optional(),
  estimatedTime: z.number().min(1).max(120).default(5),
  logoUrl: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  aiScoringEnabled: z.boolean().default(false),
  sections: z.array(sectionSchema),
  questions: z.array(questionSchema), // Questions without a section
});

type SurveyFormValues = z.infer<typeof surveyFormSchema>;

export default function SurveyEditor() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const isEditing = !!id && id !== "new";
  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({});

  const { data: survey, isLoading } = useQuery<Survey & { sections: SectionWithQuestions[]; questions: Question[] }>({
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
      sections: [],
      questions: [],
    },
  });

  const { fields: sectionFields, append: appendSection, remove: removeSection } = useFieldArray({
    control: form.control,
    name: "sections",
  });

  const { fields: questionFields, append: appendQuestion, remove: removeQuestion } = useFieldArray({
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
        sections: survey.sections?.map((s, i) => ({
          id: s.id,
          title: s.title,
          description: s.description || "",
          orderIndex: i,
          questions: s.questions?.map((q, j) => ({
            id: q.id,
            questionText: q.questionText,
            helpText: q.helpText || "",
            questionType: q.questionType,
            options: q.options || [],
            matrixRows: q.matrixRows || [],
            allowOther: q.allowOther || false,
            hasFollowUp: q.hasFollowUp || false,
            followUpTrigger: q.followUpTrigger || "",
            followUpLabel: q.followUpLabel || "",
            isRequired: q.isRequired ?? true,
            orderIndex: j,
          })) || [],
        })) || [],
        questions: survey.questions?.map((q, i) => ({
          id: q.id,
          questionText: q.questionText,
          helpText: q.helpText || "",
          questionType: q.questionType,
          options: q.options || [],
          matrixRows: q.matrixRows || [],
          allowOther: q.allowOther || false,
          hasFollowUp: q.hasFollowUp || false,
          followUpTrigger: q.followUpTrigger || "",
          followUpLabel: q.followUpLabel || "",
          isRequired: q.isRequired ?? true,
          orderIndex: i,
        })) || [],
      });
      // Expand all sections by default when loading
      const expanded: Record<number, boolean> = {};
      survey.sections?.forEach((_, i) => { expanded[i] = true; });
      setExpandedSections(expanded);
    }
  }, [survey, form]);

  const saveMutation = useMutation({
    mutationFn: async (values: SurveyFormValues): Promise<Survey | null> => {
      const method = isEditing ? "PATCH" : "POST";
      const url = isEditing ? `/api/surveys/${id}` : "/api/surveys";
      const response = await apiRequest(method, url, values);
      if (!response.ok) return null;
      return response.json();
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

  const addSection = () => {
    const newIndex = sectionFields.length;
    appendSection({
      title: "",
      description: "",
      orderIndex: newIndex,
      questions: [],
    });
    setExpandedSections(prev => ({ ...prev, [newIndex]: true }));
  };

  const addQuestionToSection = (sectionIndex: number) => {
    const currentQuestions = form.getValues(`sections.${sectionIndex}.questions`) || [];
    form.setValue(`sections.${sectionIndex}.questions`, [
      ...currentQuestions,
      {
        questionText: "",
        questionType: "text" as QuestionType,
        options: [],
        isRequired: true,
        orderIndex: currentQuestions.length,
      },
    ]);
  };

  const removeQuestionFromSection = (sectionIndex: number, questionIndex: number) => {
    const currentQuestions = form.getValues(`sections.${sectionIndex}.questions`) || [];
    form.setValue(
      `sections.${sectionIndex}.questions`,
      currentQuestions.filter((_, i) => i !== questionIndex)
    );
  };

  const addStandaloneQuestion = () => {
    appendQuestion({
      questionText: "",
      questionType: "text",
      options: [],
      isRequired: true,
      orderIndex: questionFields.length,
    });
  };

  const toggleSection = (index: number) => {
    setExpandedSections(prev => ({ ...prev, [index]: !prev[index] }));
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
              ? "Modify your survey settings, sections, and questions."
              : "Set up your new survey with custom branding, sections, and questions."}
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

              {/* Sections */}
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-semibold">Sections</h2>
                    <p className="text-sm text-muted-foreground">
                      Organize your questions into logical sections
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addSection}
                    data-testid="button-add-section"
                  >
                    <FolderPlus className="h-4 w-4 mr-2" />
                    Add Section
                  </Button>
                </div>

                {sectionFields.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground mb-4">
                      No sections yet. Add sections to organize your questions.
                    </p>
                    <Button type="button" variant="outline" onClick={addSection}>
                      <FolderPlus className="h-4 w-4 mr-2" />
                      Add Section
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sectionFields.map((section, sectionIndex) => (
                      <Card
                        key={section.id}
                        className="border-2 border-primary/20"
                        data-testid={`card-section-${sectionIndex}`}
                      >
                        <div
                          className="flex items-center gap-3 p-4 cursor-pointer bg-muted/30"
                          onClick={() => toggleSection(sectionIndex)}
                        >
                          <div className="cursor-move">
                            <GripVertical className="h-5 w-5 text-muted-foreground" />
                          </div>
                          {expandedSections[sectionIndex] ? (
                            <ChevronDown className="h-5 w-5 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-5 w-5 text-muted-foreground" />
                          )}
                          <div className="flex-1">
                            <span className="font-medium text-primary">
                              Section {sectionIndex + 1}: {form.watch(`sections.${sectionIndex}.title`) || "Untitled"}
                            </span>
                            <span className="ml-2 text-sm text-muted-foreground">
                              ({form.watch(`sections.${sectionIndex}.questions`)?.length || 0} questions)
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSection(sectionIndex);
                            }}
                            data-testid={`button-delete-section-${sectionIndex}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>

                        {expandedSections[sectionIndex] && (
                          <div className="p-4 space-y-4 border-t">
                            <div className="grid gap-4 md:grid-cols-2">
                              <FormField
                                control={form.control}
                                name={`sections.${sectionIndex}.title`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Section Title</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="e.g., Personal Information"
                                        {...field}
                                        data-testid={`input-section-title-${sectionIndex}`}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`sections.${sectionIndex}.description`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Section Description (optional)</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="Brief description of this section..."
                                        {...field}
                                        data-testid={`input-section-description-${sectionIndex}`}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            <Separator />

                            {/* Questions in this section */}
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <Label className="text-sm font-medium">Questions in this section</Label>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => addQuestionToSection(sectionIndex)}
                                  data-testid={`button-add-question-section-${sectionIndex}`}
                                >
                                  <PlusCircle className="h-4 w-4 mr-2" />
                                  Add Question
                                </Button>
                              </div>

                              {(form.watch(`sections.${sectionIndex}.questions`) || []).length === 0 ? (
                                <div className="text-center py-4 border border-dashed rounded-lg">
                                  <p className="text-sm text-muted-foreground">
                                    No questions in this section yet.
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  {(form.watch(`sections.${sectionIndex}.questions`) || []).map((_, qIndex) => (
                                    <Card
                                      key={qIndex}
                                      className="p-3 border-l-4 border-l-primary/50"
                                      data-testid={`card-section-${sectionIndex}-question-${qIndex}`}
                                    >
                                      <div className="flex items-start gap-2">
                                        <div className="pt-2 cursor-move">
                                          <GripVertical className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <div className="flex-1 space-y-3">
                                          <div className="text-xs text-muted-foreground font-medium">
                                            Q{qIndex + 1}
                                          </div>
                                          <FormField
                                            control={form.control}
                                            name={`sections.${sectionIndex}.questions.${qIndex}.questionText`}
                                            render={({ field }) => (
                                              <FormItem>
                                                <FormControl>
                                                  <Input
                                                    placeholder="Enter your question..."
                                                    {...field}
                                                    data-testid={`input-section-${sectionIndex}-question-text-${qIndex}`}
                                                  />
                                                </FormControl>
                                                <FormMessage />
                                              </FormItem>
                                            )}
                                          />
                                          <div className="grid grid-cols-2 gap-3">
                                            <FormField
                                              control={form.control}
                                              name={`sections.${sectionIndex}.questions.${qIndex}.questionType`}
                                              render={({ field }) => (
                                                <FormItem>
                                                  <FormLabel className="text-xs">Type</FormLabel>
                                                  <Select
                                                    onValueChange={field.onChange}
                                                    value={field.value}
                                                  >
                                                    <FormControl>
                                                      <SelectTrigger data-testid={`select-section-${sectionIndex}-question-type-${qIndex}`}>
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
                                              name={`sections.${sectionIndex}.questions.${qIndex}.isRequired`}
                                              render={({ field }) => (
                                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2 mt-5">
                                                  <FormLabel className="text-xs">Required</FormLabel>
                                                  <FormControl>
                                                    <Switch
                                                      checked={field.value}
                                                      onCheckedChange={field.onChange}
                                                      data-testid={`switch-section-${sectionIndex}-required-${qIndex}`}
                                                    />
                                                  </FormControl>
                                                </FormItem>
                                              )}
                                            />
                                          </div>

                                          <FormField
                                            control={form.control}
                                            name={`sections.${sectionIndex}.questions.${qIndex}.helpText`}
                                            render={({ field }) => (
                                              <FormItem>
                                                <FormLabel className="text-xs">Help Text (optional)</FormLabel>
                                                <FormControl>
                                                  <Input
                                                    placeholder="Additional context or instructions"
                                                    {...field}
                                                    value={field.value || ""}
                                                    data-testid={`input-section-${sectionIndex}-helptext-${qIndex}`}
                                                  />
                                                </FormControl>
                                              </FormItem>
                                            )}
                                          />

                                          {(form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "multiple_choice" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "checkbox" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "matrix") && (
                                            <FormField
                                              control={form.control}
                                              name={`sections.${sectionIndex}.questions.${qIndex}.options`}
                                              render={({ field }) => (
                                                <FormItem>
                                                  <FormLabel className="text-xs">
                                                    {form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "matrix" 
                                                      ? "Column Headers (one per line)" 
                                                      : "Options (one per line)"}
                                                  </FormLabel>
                                                  <FormControl>
                                                    <Textarea
                                                      placeholder={form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "matrix" 
                                                        ? "None\nBasic\nAdvanced" 
                                                        : "Option 1\nOption 2\nOption 3"}
                                                      value={(field.value || []).join("\n")}
                                                      onChange={(e) => {
                                                        const options = e.target.value.split("\n").filter(Boolean);
                                                        field.onChange(options);
                                                      }}
                                                      data-testid={`textarea-section-${sectionIndex}-options-${qIndex}`}
                                                    />
                                                  </FormControl>
                                                </FormItem>
                                              )}
                                            />
                                          )}

                                          {form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "matrix" && (
                                            <FormField
                                              control={form.control}
                                              name={`sections.${sectionIndex}.questions.${qIndex}.matrixRows`}
                                              render={({ field }) => (
                                                <FormItem>
                                                  <FormLabel className="text-xs">Row Labels (one per line)</FormLabel>
                                                  <FormControl>
                                                    <Textarea
                                                      placeholder="Row 1 label&#10;Row 2 label&#10;Row 3 label"
                                                      value={(field.value || []).map((r: { label: string }) => r.label).join("\n")}
                                                      onChange={(e) => {
                                                        const rows = e.target.value.split("\n").filter(Boolean).map((label, i) => ({
                                                          id: `row-${i}`,
                                                          label,
                                                        }));
                                                        field.onChange(rows);
                                                      }}
                                                      rows={5}
                                                      data-testid={`textarea-section-${sectionIndex}-matrix-rows-${qIndex}`}
                                                    />
                                                  </FormControl>
                                                </FormItem>
                                              )}
                                            />
                                          )}

                                          {(form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "multiple_choice" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "checkbox") && (
                                            <FormField
                                              control={form.control}
                                              name={`sections.${sectionIndex}.questions.${qIndex}.allowOther`}
                                              render={({ field }) => (
                                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2">
                                                  <FormLabel className="text-xs">Allow "Other" option with text input</FormLabel>
                                                  <FormControl>
                                                    <Switch
                                                      checked={field.value || false}
                                                      onCheckedChange={field.onChange}
                                                      data-testid={`switch-section-${sectionIndex}-allow-other-${qIndex}`}
                                                    />
                                                  </FormControl>
                                                </FormItem>
                                              )}
                                            />
                                          )}

                                          {(form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "multiple_choice" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "checkbox" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "yes_no" ||
                                            form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`) === "yes_no_partial") && (
                                            <div className="space-y-2 border rounded-lg p-2">
                                              <FormField
                                                control={form.control}
                                                name={`sections.${sectionIndex}.questions.${qIndex}.hasFollowUp`}
                                                render={({ field }) => (
                                                  <FormItem className="flex flex-row items-center justify-between">
                                                    <FormLabel className="text-xs">Show follow-up text field</FormLabel>
                                                    <FormControl>
                                                      <Switch
                                                        checked={field.value || false}
                                                        onCheckedChange={field.onChange}
                                                        data-testid={`switch-section-${sectionIndex}-has-followup-${qIndex}`}
                                                      />
                                                    </FormControl>
                                                  </FormItem>
                                                )}
                                              />
                                              {form.watch(`sections.${sectionIndex}.questions.${qIndex}.hasFollowUp`) && (
                                                <>
                                                  <FormField
                                                    control={form.control}
                                                    name={`sections.${sectionIndex}.questions.${qIndex}.followUpTrigger`}
                                                    render={({ field }) => (
                                                      <FormItem>
                                                        <FormLabel className="text-xs">Show when answer is:</FormLabel>
                                                        <FormControl>
                                                          <Input
                                                            placeholder="e.g., No, Other, Partial"
                                                            {...field}
                                                            value={field.value || ""}
                                                            data-testid={`input-section-${sectionIndex}-followup-trigger-${qIndex}`}
                                                          />
                                                        </FormControl>
                                                      </FormItem>
                                                    )}
                                                  />
                                                  <FormField
                                                    control={form.control}
                                                    name={`sections.${sectionIndex}.questions.${qIndex}.followUpLabel`}
                                                    render={({ field }) => (
                                                      <FormItem>
                                                        <FormLabel className="text-xs">Follow-up label:</FormLabel>
                                                        <FormControl>
                                                          <Input
                                                            placeholder="Please explain:"
                                                            {...field}
                                                            value={field.value || ""}
                                                            data-testid={`input-section-${sectionIndex}-followup-label-${qIndex}`}
                                                          />
                                                        </FormControl>
                                                      </FormItem>
                                                    )}
                                                  />
                                                </>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          onClick={() => removeQuestionFromSection(sectionIndex, qIndex)}
                                          data-testid={`button-delete-section-${sectionIndex}-question-${qIndex}`}
                                        >
                                          <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                      </div>
                                    </Card>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </Card>

              {/* Standalone Questions (without section) */}
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-semibold">Additional Questions</h2>
                    <p className="text-sm text-muted-foreground">
                      Questions that don't belong to any section
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addStandaloneQuestion}
                    data-testid="button-add-question"
                  >
                    <PlusCircle className="h-4 w-4 mr-2" />
                    Add Question
                  </Button>
                </div>

                {questionFields.length === 0 ? (
                  <div className="text-center py-6 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground text-sm">
                      No standalone questions. Add questions here or organize them in sections above.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {questionFields.map((field, index) => (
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

                            <FormField
                              control={form.control}
                              name={`questions.${index}.helpText`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-xs">Help Text (optional)</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="Additional context or instructions"
                                      {...field}
                                      value={field.value || ""}
                                      data-testid={`input-helptext-${index}`}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />

                            {(form.watch(`questions.${index}.questionType`) === "multiple_choice" ||
                              form.watch(`questions.${index}.questionType`) === "checkbox" ||
                              form.watch(`questions.${index}.questionType`) === "matrix") && (
                              <FormField
                                control={form.control}
                                name={`questions.${index}.options`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">
                                      {form.watch(`questions.${index}.questionType`) === "matrix" 
                                        ? "Column Headers (one per line)" 
                                        : "Options (one per line)"}
                                    </FormLabel>
                                    <FormControl>
                                      <Textarea
                                        placeholder={form.watch(`questions.${index}.questionType`) === "matrix" 
                                          ? "None\nBasic\nAdvanced" 
                                          : "Option 1\nOption 2\nOption 3"}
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

                            {form.watch(`questions.${index}.questionType`) === "matrix" && (
                              <FormField
                                control={form.control}
                                name={`questions.${index}.matrixRows`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Row Labels (one per line)</FormLabel>
                                    <FormControl>
                                      <Textarea
                                        placeholder="Row 1 label&#10;Row 2 label&#10;Row 3 label"
                                        value={(field.value || []).map((r: { label: string }) => r.label).join("\n")}
                                        onChange={(e) => {
                                          const rows = e.target.value.split("\n").filter(Boolean).map((label, i) => ({
                                            id: `row-${i}`,
                                            label,
                                          }));
                                          field.onChange(rows);
                                        }}
                                        rows={5}
                                        data-testid={`textarea-matrix-rows-${index}`}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            )}

                            {(form.watch(`questions.${index}.questionType`) === "multiple_choice" ||
                              form.watch(`questions.${index}.questionType`) === "checkbox") && (
                              <FormField
                                control={form.control}
                                name={`questions.${index}.allowOther`}
                                render={({ field }) => (
                                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-2">
                                    <FormLabel className="text-xs">Allow "Other" option with text input</FormLabel>
                                    <FormControl>
                                      <Switch
                                        checked={field.value || false}
                                        onCheckedChange={field.onChange}
                                        data-testid={`switch-allow-other-${index}`}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            )}

                            {(form.watch(`questions.${index}.questionType`) === "multiple_choice" ||
                              form.watch(`questions.${index}.questionType`) === "checkbox" ||
                              form.watch(`questions.${index}.questionType`) === "yes_no" ||
                              form.watch(`questions.${index}.questionType`) === "yes_no_partial") && (
                              <div className="space-y-2 border rounded-lg p-2">
                                <FormField
                                  control={form.control}
                                  name={`questions.${index}.hasFollowUp`}
                                  render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between">
                                      <FormLabel className="text-xs">Show follow-up text field</FormLabel>
                                      <FormControl>
                                        <Switch
                                          checked={field.value || false}
                                          onCheckedChange={field.onChange}
                                          data-testid={`switch-has-followup-${index}`}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                                {form.watch(`questions.${index}.hasFollowUp`) && (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name={`questions.${index}.followUpTrigger`}
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel className="text-xs">Show when answer is:</FormLabel>
                                          <FormControl>
                                            <Input
                                              placeholder="e.g., No, Other, Partial"
                                              {...field}
                                              value={field.value || ""}
                                              data-testid={`input-followup-trigger-${index}`}
                                            />
                                          </FormControl>
                                        </FormItem>
                                      )}
                                    />
                                    <FormField
                                      control={form.control}
                                      name={`questions.${index}.followUpLabel`}
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel className="text-xs">Follow-up label:</FormLabel>
                                          <FormControl>
                                            <Input
                                              placeholder="Please explain:"
                                              {...field}
                                              value={field.value || ""}
                                              data-testid={`input-followup-label-${index}`}
                                            />
                                          </FormControl>
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeQuestion(index)}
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
