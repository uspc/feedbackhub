import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  ArrowLeft,
  ArrowRight,
  Send,
  Star,
  AlertCircle,
  ClipboardList,
  FolderOpen,
  Layers,
  Lock,
  KeyRound,
  FlaskConical,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { SurveyWithQuestions, Question, SectionWithQuestions } from "@shared/schema";

const responseFormSchema = z.object({
  respondentEmail: z.string().email("Please enter a valid email address"),
  respondentName: z.string().optional(),
  answers: z.record(z.union([
    z.string(), 
    z.array(z.string()), 
    z.number(),
    z.record(z.union([z.string(), z.array(z.string())])) // For matrix questions with number/text inputs
  ])),
});

type ResponseFormValues = z.infer<typeof responseFormSchema>;

type Step = 
  | { type: "contact" }
  | { type: "section"; section: SectionWithQuestions; index: number }
  | { type: "questions"; questions: Question[] };

function RatingInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex gap-2">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          onClick={() => onChange(rating)}
          className={`p-2 rounded-lg transition-all ${
            value >= rating
              ? "text-yellow-500 scale-110"
              : "text-muted-foreground hover:text-yellow-400"
          }`}
          data-testid={`rating-star-${rating}`}
        >
          <Star
            className={`h-8 w-8 ${value >= rating ? "fill-current" : ""}`}
          />
        </button>
      ))}
    </div>
  );
}

export default function SurveyForm() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const [currentStep, setCurrentStep] = useState(0);
  const [pinInput, setPinInput] = useState("");
  const [accessGranted, setAccessGranted] = useState(false);
  const [validatedEmail, setValidatedEmail] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const { toast } = useToast();

  // Scroll to top whenever step changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentStep]);

  // Parse token from URL query params
  const urlParams = new URLSearchParams(searchString);
  const token = urlParams.get("token");

  const { data: survey, isLoading, error } = useQuery<SurveyWithQuestions>({
    queryKey: ["/api/surveys", id, "public"],
  });

  const form = useForm<ResponseFormValues>({
    resolver: zodResolver(responseFormSchema),
    defaultValues: {
      respondentEmail: "",
      respondentName: "",
      answers: {},
    },
  });

  // Watch all form values to trigger re-renders for canProceed validation
  const watchedValues = form.watch();

  // If validated email is set, update the form
  useEffect(() => {
    if (validatedEmail) {
      form.setValue("respondentEmail", validatedEmail);
    }
  }, [validatedEmail, form]);

  // Load existing draft after PIN validation
  const loadExistingDraft = async () => {
    if (!token) return;
    
    try {
      const response = await fetch(`/api/surveys/${id}/draft?token=${token}`);
      const data = await response.json();
      
      if (data.draft) {
        // Restore form values from draft
        if (data.draft.name) {
          form.setValue("respondentName", data.draft.name);
        }
        if (data.draft.answers && Object.keys(data.draft.answers).length > 0) {
          form.setValue("answers", data.draft.answers);
        }
        if (data.draft.currentStep > 0) {
          setCurrentStep(data.draft.currentStep);
        }
        toast({
          title: "Draft Restored",
          description: "Your previous progress has been loaded.",
        });
      }
    } catch (err) {
      console.error("Failed to load draft:", err);
    }
  };

  // Save draft progress
  const saveDraftProgress = async (step: number) => {
    if (!token || !accessGranted) return;
    
    const values = form.getValues();
    
    try {
      await fetch(`/api/surveys/${id}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          email: values.respondentEmail,
          name: values.respondentName || "",
          answers: values.answers || {},
          currentStep: step,
        }),
      });
    } catch (err) {
      console.error("Failed to save draft:", err);
    }
  };

  const handlePinValidation = async () => {
    if (!pinInput || pinInput.length !== 6) {
      setPinError("Please enter a 6-digit PIN");
      return;
    }

    setIsValidating(true);
    setPinError(null);

    try {
      const response = await fetch(`/api/surveys/${id}/validate-access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pin: pinInput }),
      });

      const data = await response.json();

      if (response.ok && data.valid) {
        setAccessGranted(true);
        setValidatedEmail(data.email);
        
        // Load any existing draft after successful validation
        setTimeout(loadExistingDraft, 100);
        
        toast({
          title: "Access Granted",
          description: "You can now proceed with the survey.",
        });
      } else {
        setPinError(data.error || "Invalid PIN. Please try again.");
      }
    } catch (err) {
      setPinError("Failed to validate PIN. Please try again.");
    } finally {
      setIsValidating(false);
    }
  };

  const submitMutation = useMutation({
    mutationFn: async (values: ResponseFormValues) => {
      return apiRequest("POST", `/api/surveys/${id}/responses`, values);
    },
    onSuccess: () => {
      setLocation(`/survey/${id}/success`);
    },
    onError: () => {
      toast({
        title: "Submission failed",
        description: "There was an error submitting your response. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl p-8">
          <div className="space-y-6">
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <div className="flex justify-between">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-10 w-24" />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (error || !survey || !survey.isActive) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h1 className="text-xl font-bold mb-2">Survey Unavailable</h1>
          <p className="text-muted-foreground">
            This survey is not available or no longer accepting responses.
          </p>
        </Card>
      </div>
    );
  }

  // If there's a token in URL and access hasn't been granted, show PIN entry
  if (token && !accessGranted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8">
          <div className="text-center mb-6">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-xl font-bold mb-2">{survey.title}</h1>
            <p className="text-muted-foreground">
              Please enter your 6-digit PIN to access this survey.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="pin">Access PIN</Label>
              <div className="flex gap-2 mt-1.5">
                <Input
                  id="pin"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  value={pinInput}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setPinInput(value);
                    setPinError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handlePinValidation();
                    }
                  }}
                  className="text-center text-2xl font-mono tracking-widest"
                  data-testid="input-pin"
                />
              </div>
              {pinError && (
                <p className="text-sm text-destructive mt-2 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {pinError}
                </p>
              )}
            </div>

            <Button
              className="w-full"
              onClick={handlePinValidation}
              disabled={isValidating || pinInput.length !== 6}
              data-testid="button-verify-pin"
            >
              <KeyRound className="h-4 w-4 mr-2" />
              {isValidating ? "Verifying..." : "Verify PIN"}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Build the steps array: contact -> sections (with subsections) -> standalone questions
  const steps: Step[] = [{ type: "contact" }];
  
  // Add sections as steps - filter out disabled sections and organize hierarchy
  if (survey.sections && survey.sections.length > 0) {
    // Get all enabled main sections (no parent)
    const mainSections = survey.sections.filter(
      section => section.isEnabled !== false && !section.parentSectionId
    );
    
    mainSections.forEach((section, index) => {
      // Get enabled subsections for this parent
      const subsections = survey.sections.filter(
        sub => sub.isEnabled !== false && sub.parentSectionId === section.id
      );
      
      // Include main section if it has questions or subsections with questions
      const hasQuestions = section.questions && section.questions.length > 0;
      const hasSubsectionQuestions = subsections.some(
        sub => sub.questions && sub.questions.length > 0
      );
      
      if (hasQuestions || hasSubsectionQuestions) {
        // Create enriched section with subsections
        const sectionWithSubs: SectionWithQuestions = {
          ...section,
          subsections: subsections.filter(sub => sub.questions && sub.questions.length > 0),
        };
        steps.push({ type: "section", section: sectionWithSubs, index });
      }
    });
  }
  
  // Add standalone questions as a final step if there are any
  if (survey.questions && survey.questions.length > 0) {
    steps.push({ type: "questions", questions: survey.questions });
  }

  const totalSteps = steps.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;
  const currentStepData = steps[currentStep];

  // Get all required questions for validation (only from enabled sections)
  const getAllRequiredQuestionIds = (): string[] => {
    const ids: string[] = [];
    survey.sections?.forEach(section => {
      if (section.isEnabled !== false) {
        section.questions?.forEach(q => {
          if (q.isRequired) ids.push(q.id);
        });
      }
    });
    survey.questions?.forEach(q => {
      if (q.isRequired) ids.push(q.id);
    });
    return ids;
  };

  // Helper to check if all required questions in a list are answered
  const areQuestionsAnswered = (questions: Question[]): boolean => {
    const answers = watchedValues.answers || {};
    for (const question of questions) {
      if (question.isRequired) {
        const answer = answers[question.id];
        
        // Special handling for matrix questions
        if (question.questionType === "matrix") {
          const matrixValues = (answer as unknown as Record<string, string | string[]>) || {};
          const rows = question.matrixRows || [];
          const options = question.options || [];
          
          for (const row of rows) {
            const inputType = row.inputType || "radio";
            
            if (inputType === "radio") {
              // Radio: check row.id has a value
              if (!matrixValues[row.id]) return false;
            } else if (inputType === "checkbox") {
              // Checkbox: check row.id has at least one value selected
              const values = matrixValues[row.id];
              if (!values || (Array.isArray(values) && values.length === 0)) return false;
            } else if (inputType === "number" || inputType === "text") {
              // Number/Text: check all cellKeys have values
              for (let colIndex = 0; colIndex < options.length; colIndex++) {
                const cellKey = `${row.id}_${colIndex}`;
                const cellValue = matrixValues[cellKey];
                if (cellValue === undefined || cellValue === null || cellValue === "") return false;
              }
            }
          }
        } else {
          // Standard question validation
          if (Array.isArray(answer)) {
            if (answer.length === 0) return false;
          } else if (!answer && answer !== 0) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const canProceed = () => {
    if (currentStepData.type === "contact") {
      const email = watchedValues.respondentEmail || "";
      return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }
    
    if (currentStepData.type === "section") {
      // Check all required questions in this section
      const sectionQuestions = currentStepData.section.questions || [];
      if (!areQuestionsAnswered(sectionQuestions)) return false;
      
      // Also check all subsection questions
      const subsections = currentStepData.section.subsections || [];
      for (const subsection of subsections) {
        const subQuestions = subsection.questions || [];
        if (!areQuestionsAnswered(subQuestions)) return false;
      }
      
      return true;
    }
    
    if (currentStepData.type === "questions") {
      return areQuestionsAnswered(currentStepData.questions);
    }
    
    return true;
  };

  const handleNext = () => {
    if (currentStep < totalSteps - 1) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      // Save draft progress for token-authenticated users
      saveDraftProgress(nextStep);
    } else {
      form.handleSubmit((values) => submitMutation.mutate(values))();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Generate test data for all questions
  const populateTestData = () => {
    if (!survey) return;
    
    const testAnswers: Record<string, string | string[] | number | Record<string, string | string[]>> = {};
    
    // Gather all questions from sections and standalone
    const allQuestions: Question[] = [
      ...survey.questions,
      ...survey.sections.flatMap(s => s.questions),
    ];
    
    allQuestions.forEach((question) => {
      switch (question.questionType) {
        case "text":
          testAnswers[question.id] = `Test response for ${question.questionText.slice(0, 30)}`;
          break;
        case "textarea":
          testAnswers[question.id] = `This is a sample detailed response for testing purposes. It provides meaningful content for the question: "${question.questionText.slice(0, 50)}..."`;
          break;
        case "number":
          testAnswers[question.id] = 42;
          break;
        case "multiple_choice":
        case "yes_no":
        case "yes_no_partial":
          if (question.options && question.options.length > 0) {
            testAnswers[question.id] = question.options[0];
          }
          break;
        case "checkbox":
          if (question.options && question.options.length > 0) {
            testAnswers[question.id] = [question.options[0]];
          }
          break;
        case "rating":
          testAnswers[question.id] = "4";
          break;
        case "matrix":
          if (question.matrixRows && question.options) {
            const matrixAnswer: Record<string, string | string[]> = {};
            const columns = question.options;
            question.matrixRows.forEach((row) => {
              const inputType = row.inputType || "radio";
              if (inputType === "radio" && columns.length > 0) {
                matrixAnswer[row.id] = columns[0];
              } else if (inputType === "checkbox" && columns.length > 0) {
                matrixAnswer[row.id] = [columns[0]];
              } else if (inputType === "number") {
                columns.forEach((_: string, colIndex: number) => {
                  matrixAnswer[`${row.id}_${colIndex}`] = "5";
                });
              } else if (inputType === "text") {
                columns.forEach((_: string, colIndex: number) => {
                  matrixAnswer[`${row.id}_${colIndex}`] = "Test value";
                });
              }
            });
            testAnswers[question.id] = matrixAnswer;
          }
          break;
      }
    });
    
    // Set test email and name
    form.setValue("respondentEmail", "test@example.com");
    form.setValue("respondentName", "Test User");
    form.setValue("answers", testAnswers);
    
    toast({
      title: "Test Data Populated",
      description: "Survey form has been filled with sample data.",
    });
  };

  const renderQuestion = (question: Question) => {
    switch (question.questionType) {
      case "text":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {question.questionText}
                  {question.isRequired && <span className="text-destructive ml-1">*</span>}
                </FormLabel>
                {question.helpText && (
                  <p className="text-sm text-muted-foreground">{question.helpText}</p>
                )}
                <FormControl>
                  <Input
                    placeholder="Your answer..."
                    {...field}
                    value={field.value as string || ""}
                    data-testid={`input-answer-${question.id}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case "textarea":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {question.questionText}
                  {question.isRequired && <span className="text-destructive ml-1">*</span>}
                </FormLabel>
                {question.helpText && (
                  <p className="text-sm text-muted-foreground">{question.helpText}</p>
                )}
                <FormControl>
                  <Textarea
                    placeholder="Your detailed answer..."
                    className="min-h-[100px]"
                    {...field}
                    value={field.value as string || ""}
                    data-testid={`textarea-answer-${question.id}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case "rating":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {question.questionText}
                  {question.isRequired && <span className="text-destructive ml-1">*</span>}
                </FormLabel>
                {question.helpText && (
                  <p className="text-sm text-muted-foreground">{question.helpText}</p>
                )}
                <FormControl>
                  <RatingInput
                    value={field.value as number || 0}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case "multiple_choice":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => {
              const selectedValue = field.value as string || "";
              const isOtherSelected = selectedValue.startsWith("Other:");
              const otherText = isOtherSelected ? selectedValue.replace("Other:", "") : "";
              const matchesTrigger = question.followUpTrigger === "Other" 
                ? isOtherSelected 
                : selectedValue === question.followUpTrigger;
              const showFollowUp = question.hasFollowUp && question.followUpTrigger && matchesTrigger;
              const followUpValue = form.watch(`answers.${question.id}_followup`) as string || "";
              
              return (
                <FormItem>
                  <FormLabel>
                    {question.questionText}
                    {question.isRequired && <span className="text-destructive ml-1">*</span>}
                  </FormLabel>
                  {question.helpText && (
                    <p className="text-sm text-muted-foreground">{question.helpText}</p>
                  )}
                  <FormControl>
                    <div className="space-y-2">
                      <RadioGroup
                        onValueChange={(val) => {
                          if (val === "__other__") {
                            field.onChange("Other:");
                          } else {
                            field.onChange(val);
                          }
                        }}
                        value={isOtherSelected ? "__other__" : selectedValue}
                        className="space-y-2"
                      >
                        {(question.options || []).map((option, i) => (
                          <div
                            key={i}
                            className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                          >
                            <RadioGroupItem
                              value={option}
                              id={`${question.id}-${i}`}
                              data-testid={`radio-${question.id}-${i}`}
                            />
                            <Label
                              htmlFor={`${question.id}-${i}`}
                              className="flex-1 cursor-pointer"
                            >
                              {option}
                            </Label>
                          </div>
                        ))}
                        {question.allowOther && (
                          <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer">
                            <RadioGroupItem
                              value="__other__"
                              id={`${question.id}-other`}
                              data-testid={`radio-${question.id}-other`}
                            />
                            <Label
                              htmlFor={`${question.id}-other`}
                              className="cursor-pointer"
                            >
                              Other
                            </Label>
                          </div>
                        )}
                      </RadioGroup>
                      {isOtherSelected && (
                        <Input
                          placeholder="Please specify..."
                          value={otherText}
                          onChange={(e) => field.onChange(`Other:${e.target.value}`)}
                          className="mt-2 ml-8"
                          data-testid={`input-other-${question.id}`}
                        />
                      )}
                      {showFollowUp && (
                        <div className="mt-2 ml-8">
                          <Label className="text-sm text-muted-foreground">
                            {question.followUpLabel || "Please provide more details:"}
                          </Label>
                          <Input
                            placeholder="Please provide details..."
                            value={followUpValue}
                            onChange={(e) => form.setValue(`answers.${question.id}_followup`, e.target.value)}
                            className="mt-1"
                            data-testid={`input-followup-${question.id}`}
                          />
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        );

      case "checkbox":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => {
              const values = (field.value as string[]) || [];
              const otherEntry = values.find(v => v.startsWith("Other:"));
              const isOtherSelected = !!otherEntry;
              const otherText = otherEntry ? otherEntry.replace("Other:", "") : "";
              const regularValues = values.filter(v => !v.startsWith("Other:"));
              const matchesTrigger = question.followUpTrigger === "Other"
                ? isOtherSelected
                : values.includes(question.followUpTrigger || "");
              const hasTriggerSelected = question.hasFollowUp && question.followUpTrigger && matchesTrigger;
              const followUpValue = form.watch(`answers.${question.id}_followup`) as string || "";
              
              return (
                <FormItem>
                  <FormLabel>
                    {question.questionText}
                    {question.isRequired && <span className="text-destructive ml-1">*</span>}
                  </FormLabel>
                  {question.helpText && (
                    <p className="text-sm text-muted-foreground">{question.helpText}</p>
                  )}
                  <FormControl>
                    <div className="space-y-2">
                      {(question.options || []).map((option, i) => {
                        const isChecked = regularValues.includes(option);
                        return (
                          <div
                            key={i}
                            className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                          >
                            <Checkbox
                              id={`${question.id}-${i}`}
                              checked={isChecked}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  field.onChange([...values, option]);
                                } else {
                                  field.onChange(values.filter((v) => v !== option));
                                }
                              }}
                              data-testid={`checkbox-${question.id}-${i}`}
                            />
                            <Label
                              htmlFor={`${question.id}-${i}`}
                              className="flex-1 cursor-pointer"
                            >
                              {option}
                            </Label>
                          </div>
                        );
                      })}
                      {question.allowOther && (
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer">
                          <Checkbox
                            id={`${question.id}-other`}
                            checked={isOtherSelected}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                field.onChange([...values, "Other:"]);
                              } else {
                                field.onChange(regularValues);
                              }
                            }}
                            data-testid={`checkbox-${question.id}-other`}
                          />
                          <Label
                            htmlFor={`${question.id}-other`}
                            className="cursor-pointer"
                          >
                            Other
                          </Label>
                        </div>
                      )}
                      {isOtherSelected && (
                        <Input
                          placeholder="Please specify..."
                          value={otherText}
                          onChange={(e) => {
                            const newValues = regularValues.concat([`Other:${e.target.value}`]);
                            field.onChange(newValues);
                          }}
                          className="mt-2 ml-8"
                          data-testid={`input-other-${question.id}`}
                        />
                      )}
                      {hasTriggerSelected && (
                        <div className="mt-2 ml-8">
                          <Label className="text-sm text-muted-foreground">
                            {question.followUpLabel || "Please provide more details:"}
                          </Label>
                          <Input
                            placeholder="Please provide details..."
                            value={followUpValue}
                            onChange={(e) => form.setValue(`answers.${question.id}_followup`, e.target.value)}
                            className="mt-1"
                            data-testid={`input-followup-${question.id}`}
                          />
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        );

      case "number":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {question.questionText}
                  {question.isRequired && <span className="text-destructive ml-1">*</span>}
                </FormLabel>
                {question.helpText && (
                  <p className="text-sm text-muted-foreground">{question.helpText}</p>
                )}
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Enter a number"
                    {...field}
                    value={field.value as string || ""}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e') {
                        e.preventDefault();
                      }
                    }}
                    data-testid={`input-number-${question.id}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case "yes_no":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => {
              const selectedValue = field.value as string || "";
              const showFollowUp = question.hasFollowUp && question.followUpTrigger && selectedValue === question.followUpTrigger;
              const followUpValue = form.watch(`answers.${question.id}_followup`) as string || "";
              
              return (
                <FormItem>
                  <FormLabel>
                    {question.questionText}
                    {question.isRequired && <span className="text-destructive ml-1">*</span>}
                  </FormLabel>
                  {question.helpText && (
                    <p className="text-sm text-muted-foreground">{question.helpText}</p>
                  )}
                  <FormControl>
                    <div className="space-y-2">
                      <RadioGroup
                        onValueChange={field.onChange}
                        value={selectedValue}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer flex-1">
                          <RadioGroupItem value="Yes" id={`${question.id}-yes`} data-testid={`radio-${question.id}-yes`} />
                          <Label htmlFor={`${question.id}-yes`} className="flex-1 cursor-pointer">Yes</Label>
                        </div>
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer flex-1">
                          <RadioGroupItem value="No" id={`${question.id}-no`} data-testid={`radio-${question.id}-no`} />
                          <Label htmlFor={`${question.id}-no`} className="flex-1 cursor-pointer">No</Label>
                        </div>
                      </RadioGroup>
                      {showFollowUp && (
                        <div className="mt-2">
                          <Label className="text-sm text-muted-foreground">
                            {question.followUpLabel || "Please provide more details:"}
                          </Label>
                          <Input
                            placeholder="Please provide details..."
                            value={followUpValue}
                            onChange={(e) => form.setValue(`answers.${question.id}_followup`, e.target.value)}
                            className="mt-1"
                            data-testid={`input-followup-${question.id}`}
                          />
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        );

      case "yes_no_partial":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => {
              const selectedValue = field.value as string || "";
              const showFollowUp = question.hasFollowUp && question.followUpTrigger && selectedValue === question.followUpTrigger;
              const followUpValue = form.watch(`answers.${question.id}_followup`) as string || "";
              
              return (
                <FormItem>
                  <FormLabel>
                    {question.questionText}
                    {question.isRequired && <span className="text-destructive ml-1">*</span>}
                  </FormLabel>
                  {question.helpText && (
                    <p className="text-sm text-muted-foreground">{question.helpText}</p>
                  )}
                  <FormControl>
                    <div className="space-y-2">
                      <RadioGroup
                        onValueChange={field.onChange}
                        value={selectedValue}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer flex-1">
                          <RadioGroupItem value="Yes" id={`${question.id}-yes`} data-testid={`radio-${question.id}-yes`} />
                          <Label htmlFor={`${question.id}-yes`} className="flex-1 cursor-pointer">Yes</Label>
                        </div>
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer flex-1">
                          <RadioGroupItem value="No" id={`${question.id}-no`} data-testid={`radio-${question.id}-no`} />
                          <Label htmlFor={`${question.id}-no`} className="flex-1 cursor-pointer">No</Label>
                        </div>
                        <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer flex-1">
                          <RadioGroupItem value="Partial" id={`${question.id}-partial`} data-testid={`radio-${question.id}-partial`} />
                          <Label htmlFor={`${question.id}-partial`} className="flex-1 cursor-pointer">Partial</Label>
                        </div>
                      </RadioGroup>
                      {showFollowUp && (
                        <div className="mt-2">
                          <Label className="text-sm text-muted-foreground">
                            {question.followUpLabel || "Please provide more details:"}
                          </Label>
                          <Input
                            placeholder="Please provide details..."
                            value={followUpValue}
                            onChange={(e) => form.setValue(`answers.${question.id}_followup`, e.target.value)}
                            className="mt-1"
                            data-testid={`input-followup-${question.id}`}
                          />
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        );

      case "matrix":
        return (
          <FormField
            control={form.control}
            name={`answers.${question.id}`}
            render={({ field }) => {
              const matrixValues = (field.value as unknown as Record<string, string | string[]>) || {};
              
              const renderMatrixCell = (row: { id: string; label: string; inputType?: string }, option: string, rowIndex: number, colIndex: number) => {
                const inputType = row.inputType || "radio";
                const cellKey = `${row.id}_${colIndex}`;
                
                switch (inputType) {
                  case "radio":
                    return (
                      <RadioGroup
                        value={(matrixValues[row.id] as string) || ""}
                        onValueChange={(value) => {
                          field.onChange({
                            ...matrixValues,
                            [row.id]: value,
                          });
                        }}
                      >
                        <RadioGroupItem
                          value={option}
                          id={`${question.id}-${row.id}-${colIndex}`}
                          data-testid={`matrix-${question.id}-${rowIndex}-${colIndex}`}
                        />
                      </RadioGroup>
                    );
                  case "checkbox":
                    const selectedValues = (matrixValues[row.id] as string[]) || [];
                    const isChecked = selectedValues.includes(option);
                    return (
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          const newValues = checked
                            ? [...selectedValues, option]
                            : selectedValues.filter(v => v !== option);
                          field.onChange({
                            ...matrixValues,
                            [row.id]: newValues,
                          });
                        }}
                        id={`${question.id}-${row.id}-${colIndex}`}
                        data-testid={`matrix-${question.id}-${rowIndex}-${colIndex}`}
                      />
                    );
                  case "number":
                    return (
                      <Input
                        type="number"
                        min={0}
                        value={(matrixValues[cellKey] as string) || ""}
                        onChange={(e) => {
                          field.onChange({
                            ...matrixValues,
                            [cellKey]: e.target.value,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e') {
                            e.preventDefault();
                          }
                        }}
                        className="w-20 text-center"
                        data-testid={`matrix-${question.id}-${rowIndex}-${colIndex}`}
                      />
                    );
                  case "text":
                    return (
                      <Textarea
                        value={(matrixValues[cellKey] as string) || ""}
                        onChange={(e) => {
                          field.onChange({
                            ...matrixValues,
                            [cellKey]: e.target.value,
                          });
                        }}
                        className="w-full min-w-[150px] min-h-[80px] resize-y"
                        placeholder="Enter text..."
                        data-testid={`matrix-${question.id}-${rowIndex}-${colIndex}`}
                      />
                    );
                  default:
                    return null;
                }
              };
              
              const isTransposed = question.matrixLayout === "transposed";
              const rows = question.matrixRows || [];
              const options = question.options || [];
              
              return (
                <FormItem>
                  <FormLabel>
                    {question.questionText}
                    {question.isRequired && <span className="text-destructive ml-1">*</span>}
                  </FormLabel>
                  {question.helpText && (
                    <p className="text-sm text-muted-foreground">{question.helpText}</p>
                  )}
                  <FormControl>
                    <div className="overflow-x-auto">
                      {isTransposed ? (
                        <table className="w-full border-collapse">
                          <thead>
                            <tr>
                              <th className="text-left p-2 border-b font-medium text-sm"></th>
                              {rows.map((row, i) => (
                                <th key={row.id} className="text-center p-2 border-b font-medium text-sm min-w-[80px]">
                                  {row.label}
                                  {row.inputType && row.inputType !== "radio" && (
                                    <span className="ml-1 text-xs text-muted-foreground block">
                                      ({row.inputType === "checkbox" ? "multi-select" : row.inputType})
                                    </span>
                                  )}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {options.map((option, optionIndex) => (
                              <tr key={optionIndex} className="border-b last:border-b-0">
                                <td className="p-2 text-sm font-medium">{option}</td>
                                {rows.map((row, rowIndex) => (
                                  <td key={row.id} className="text-center p-2">
                                    {renderMatrixCell(row, option, rowIndex, optionIndex)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <table className="w-full border-collapse">
                          <thead>
                            <tr>
                              <th className="text-left p-2 border-b font-medium text-sm"></th>
                              {options.map((option, i) => (
                                <th key={i} className="text-center p-2 border-b font-medium text-sm min-w-[80px]">
                                  {option}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((row, rowIndex) => (
                              <tr key={row.id} className="border-b last:border-b-0">
                                <td className="p-2 text-sm">
                                  {row.label}
                                  {row.inputType && row.inputType !== "radio" && (
                                    <span className="ml-1 text-xs text-muted-foreground">
                                      ({row.inputType === "checkbox" ? "multi-select" : row.inputType})
                                    </span>
                                  )}
                                </td>
                                {options.map((option, colIndex) => (
                                  <td key={colIndex} className="text-center p-2">
                                    {renderMatrixCell(row, option, rowIndex, colIndex)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        );

      default:
        return null;
    }
  };

  const renderStepContent = () => {
    if (currentStepData.type === "contact") {
      return (
        <div className="space-y-6">
          <div className="text-center mb-8">
            <div className="h-12 w-12 rounded-lg gradient-primary flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="h-6 w-6 text-white" />
            </div>
            <h2 className="text-xl font-bold">Let's get started</h2>
            <p className="text-muted-foreground mt-1">
              Please enter your contact information
            </p>
          </div>

          <FormField
            control={form.control}
            name="respondentEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email Address *</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="your@email.com"
                    {...field}
                    data-testid="input-email"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="respondentName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name (Optional)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Your name"
                    {...field}
                    data-testid="input-name"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      );
    }

    if (currentStepData.type === "section") {
      const { section } = currentStepData;
      const subsections = section.subsections || [];
      
      return (
        <div className="space-y-6">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FolderOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-bold" data-testid="text-section-title">
                  {section.title}
                </h2>
                {section.description && (
                  <p className="text-muted-foreground text-sm">{section.description}</p>
                )}
              </div>
            </div>
          </div>

          {/* Main section questions */}
          {(section.questions && section.questions.length > 0) && (
            <div className="space-y-6">
              {section.questions.map((question, qIndex) => (
                <div key={question.id} data-testid={`question-wrapper-${question.id}`}>
                  {renderQuestion(question)}
                  {qIndex < (section.questions?.length || 0) - 1 && (
                    <Separator className="mt-6" />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Subsections */}
          {subsections.length > 0 && (
            <div className="space-y-8">
              {subsections.map((subsection, subIndex) => (
                <div key={subsection.id} className="border-l-4 border-accent pl-4 py-2">
                  <div className="flex items-center gap-2 mb-4">
                    <Layers className="h-4 w-4 text-accent" />
                    <h3 className="text-lg font-semibold text-accent" data-testid={`text-subsection-title-${subIndex}`}>
                      {subsection.title}
                    </h3>
                  </div>
                  {subsection.description && (
                    <p className="text-muted-foreground text-sm mb-4">{subsection.description}</p>
                  )}
                  <div className="space-y-6">
                    {(subsection.questions || []).map((question, qIndex) => (
                      <div key={question.id} data-testid={`question-wrapper-${question.id}`}>
                        {renderQuestion(question)}
                        {qIndex < (subsection.questions?.length || 0) - 1 && (
                          <Separator className="mt-6" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (currentStepData.type === "questions") {
      return (
        <div className="space-y-6">
          <div className="mb-6">
            <h2 className="text-xl font-bold" data-testid="text-additional-questions">
              Additional Questions
            </h2>
          </div>

          <div className="space-y-6">
            {currentStepData.questions.map((question, qIndex) => (
              <div key={question.id} data-testid={`question-wrapper-${question.id}`}>
                {renderQuestion(question)}
                {qIndex < currentStepData.questions.length - 1 && (
                  <Separator className="mt-6" />
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl overflow-hidden" data-testid="card-survey-form">
        {survey.logoUrl && (
          <div className="p-4 bg-muted/30 border-b flex justify-center">
            <img
              src={survey.logoUrl}
              alt="Company logo"
              className="h-10 object-contain"
            />
          </div>
        )}

        <div className="p-6 border-b">
          <div className="flex items-center justify-between mb-2 text-sm text-muted-foreground">
            <span>
              Step {currentStep + 1} of {totalSteps}
            </span>
            <span>{Math.round(progress)}% complete</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <Form {...form}>
          <form className="p-8 max-h-[60vh] overflow-y-auto">
            {renderStepContent()}
          </form>
        </Form>

        <div className="p-6 border-t bg-muted/30 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleBack}
            disabled={currentStep === 0}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            {survey?.enableTestMode && (
              <Button
                type="button"
                variant="outline"
                onClick={populateTestData}
                className="border-orange-500 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950"
                data-testid="button-populate-test-data"
              >
                <FlaskConical className="h-4 w-4 mr-2" />
                Fill Test Data
              </Button>
            )}
            <Button
              type="button"
              onClick={handleNext}
              disabled={!canProceed() || submitMutation.isPending}
              data-testid="button-next"
            >
            {currentStep === totalSteps - 1 ? (
              <>
                {submitMutation.isPending ? "Submitting..." : "Submit"}
                <Send className="h-4 w-4 ml-2" />
              </>
            ) : (
              <>
                Next
                <ArrowRight className="h-4 w-4 ml-2" />
              </>
            )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
