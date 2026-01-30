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
  Plus,
  Trash2,
  GripVertical,
  Brain,
  Clock,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  FlaskConical,
} from "lucide-react";

import type { MatrixInputType } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LogoUploader } from "@/components/LogoUploader";
import type { Survey, Question, QuestionType, SurveySection, SectionWithQuestions } from "@shared/schema";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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
  inputType: z.enum(["radio", "checkbox", "number", "text"]).optional(),
});

const matrixInputTypeOptions = [
  { value: "radio", label: "Radio (single select)" },
  { value: "checkbox", label: "Checkbox (multi-select)" },
  { value: "number", label: "Number input" },
  { value: "text", label: "Text input" },
];

const questionSchema = z.object({
  id: z.string().optional(),
  questionText: z.string().min(1, "Question text is required"),
  helpText: z.string().optional(),
  questionType: z.enum(["text", "textarea", "number", "rating", "multiple_choice", "checkbox", "yes_no", "yes_no_partial", "matrix"]),
  options: z.array(z.string()).optional(),
  matrixRows: z.array(matrixRowSchema).optional(),
  matrixLayout: z.enum(["standard", "transposed"]).optional(),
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
  isEnabled: z.boolean().default(true), // Toggle to hide section during survey filling
  isCollapsed: z.boolean().default(false), // Toggle to collapse section in survey designer
  parentSectionId: z.string().nullable().optional(), // For subsections - references parent section id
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
  enableTestMode: z.boolean().default(false),
  sections: z.array(sectionSchema),
  questions: z.array(questionSchema), // Questions without a section
});

type SurveyFormValues = z.infer<typeof surveyFormSchema>;

interface SortableSectionProps {
  id: string;
  sectionIndex: number;
  form: ReturnType<typeof useForm<SurveyFormValues>>;
  sensors: ReturnType<typeof useSensors>;
  expandedSections: Record<number, boolean>;
  toggleSection: (index: number) => void;
  removeSection: (index: number) => void;
  addQuestionToSection: (sectionIndex: number) => void;
  removeQuestionFromSection: (sectionIndex: number, questionIndex: number) => void;
  handleQuestionDragEnd: (sectionIndex: number) => (event: DragEndEvent) => void;
  questionTypes: { value: QuestionType; label: string }[];
  addSubsection: (parentSectionId: string) => void;
  allSections: { id?: string; title: string; parentSectionId?: string | null }[];
  isSubsection?: boolean;
}

function SortableSection({
  id,
  sectionIndex,
  form,
  sensors,
  expandedSections,
  toggleSection,
  removeSection,
  addQuestionToSection,
  removeQuestionFromSection,
  handleQuestionDragEnd,
  questionTypes,
  addSubsection,
  allSections,
  isSubsection = false,
}: SortableSectionProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const questions = form.watch(`sections.${sectionIndex}.questions`) || [];
  const isEnabled = form.watch(`sections.${sectionIndex}.isEnabled`) ?? true;
  const sectionId = form.watch(`sections.${sectionIndex}.id`);
  const tempSectionId = `temp-section-${sectionIndex}`;
  const effectiveSectionId = sectionId || tempSectionId;
  const subsectionCount = allSections.filter(s => s.parentSectionId === effectiveSectionId).length;

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={`border-2 ${isEnabled ? 'border-primary/20' : 'border-muted opacity-60'} ${isSubsection ? 'ml-6 border-l-4 border-l-accent' : ''}`}
      data-testid={`card-section-${sectionIndex}`}
    >
      <div
        className={`flex items-center gap-3 p-4 cursor-pointer ${isEnabled ? 'bg-muted/30' : 'bg-muted/50'}`}
        onClick={() => toggleSection(sectionIndex)}
      >
        <div
          className="cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-5 w-5 text-muted-foreground" />
        </div>
        {expandedSections[sectionIndex] ? (
          <ChevronDown className="h-5 w-5 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {isSubsection && <Layers className="h-4 w-4 text-accent" />}
            <span className={`font-medium ${isEnabled ? 'text-primary' : 'text-muted-foreground line-through'}`}>
              {isSubsection ? 'Subsection: ' : `Section ${sectionIndex + 1}: `}
              {form.watch(`sections.${sectionIndex}.title`) || "Untitled"}
            </span>
          </div>
          <span className="ml-2 text-sm text-muted-foreground">
            ({questions.length} questions{subsectionCount > 0 ? `, ${subsectionCount} subsection${subsectionCount > 1 ? 's' : ''}` : ''})
          </span>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-1">
            {isEnabled ? (
              <Eye className="h-4 w-4 text-green-600" />
            ) : (
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            )}
            <Switch
              checked={isEnabled}
              onCheckedChange={(checked) => {
                form.setValue(`sections.${sectionIndex}.isEnabled`, checked);
              }}
              data-testid={`switch-section-enabled-${sectionIndex}`}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => removeSection(sectionIndex)}
            data-testid={`button-delete-section-${sectionIndex}`}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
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

          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Label className="text-sm font-medium">Questions in this section</Label>
              <div className="flex gap-2">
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
                {!isSubsection && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addSubsection(effectiveSectionId)}
                    data-testid={`button-add-subsection-${sectionIndex}`}
                  >
                    <Layers className="h-4 w-4 mr-2" />
                    Add Subsection
                  </Button>
                )}
              </div>
            </div>

            {questions.length === 0 ? (
              <div className="text-center py-4 border border-dashed rounded-lg">
                <p className="text-sm text-muted-foreground">
                  No questions in this section yet.
                </p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleQuestionDragEnd(sectionIndex)}
              >
                <SortableContext
                  items={questions.map((_, i) => `section-${sectionIndex}-question-${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-3">
                    {questions.map((_, qIndex) => (
                      <SortableQuestion
                        key={`section-${sectionIndex}-question-${qIndex}`}
                        id={`section-${sectionIndex}-question-${qIndex}`}
                        sectionIndex={sectionIndex}
                        qIndex={qIndex}
                        form={form}
                        removeQuestionFromSection={removeQuestionFromSection}
                        questionTypes={questionTypes}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

interface SortableQuestionProps {
  id: string;
  sectionIndex: number;
  qIndex: number;
  form: ReturnType<typeof useForm<SurveyFormValues>>;
  removeQuestionFromSection: (sectionIndex: number, questionIndex: number) => void;
  questionTypes: { value: QuestionType; label: string }[];
}

function SortableQuestion({
  id,
  sectionIndex,
  qIndex,
  form,
  removeQuestionFromSection,
  questionTypes,
}: SortableQuestionProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const questionType = form.watch(`sections.${sectionIndex}.questions.${qIndex}.questionType`);

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className="p-3 border-l-4 border-l-primary/50"
      data-testid={`card-section-${sectionIndex}-question-${qIndex}`}
    >
      <div className="flex items-start gap-2">
        <div
          className="pt-2 cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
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
                  <Select onValueChange={field.onChange} value={field.value}>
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

          {(questionType === "multiple_choice" || questionType === "checkbox" || questionType === "matrix") && (
            <FormField
              control={form.control}
              name={`sections.${sectionIndex}.questions.${qIndex}.options`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">
                    {questionType === "matrix" ? "Column Headers (one per line)" : "Options (one per line)"}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={questionType === "matrix" ? "None\nBasic\nAdvanced" : "Option 1\nOption 2\nOption 3"}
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

          {questionType === "matrix" && (
            <FormField
              control={form.control}
              name={`sections.${sectionIndex}.questions.${qIndex}.matrixLayout`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Matrix Layout</FormLabel>
                  <Select
                    value={field.value || "standard"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger data-testid={`select-section-${sectionIndex}-matrix-layout-${qIndex}`}>
                      <SelectValue placeholder="Select layout" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">Standard (Rows on left, Columns on top)</SelectItem>
                      <SelectItem value="transposed">Transposed (Columns on left, Rows on top)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          )}

          {questionType === "matrix" && (
            <FormField
              control={form.control}
              name={`sections.${sectionIndex}.questions.${qIndex}.matrixRows`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Matrix Rows</FormLabel>
                  <div className="space-y-2">
                    {(field.value || []).map((row: { id: string; label: string; inputType?: string }, rowIdx: number) => (
                      <div key={row.id} className="flex items-center gap-2 p-2 border rounded-md bg-muted/30">
                        <Input
                          placeholder="Row label"
                          value={row.label}
                          onChange={(e) => {
                            const updatedRows = [...(field.value || [])];
                            updatedRows[rowIdx] = { ...updatedRows[rowIdx], label: e.target.value };
                            field.onChange(updatedRows);
                          }}
                          className="flex-1"
                          data-testid={`input-section-${sectionIndex}-matrix-row-label-${qIndex}-${rowIdx}`}
                        />
                        <Select
                          value={row.inputType || "radio"}
                          onValueChange={(value) => {
                            const updatedRows = [...(field.value || [])];
                            updatedRows[rowIdx] = { ...updatedRows[rowIdx], inputType: value as MatrixInputType };
                            field.onChange(updatedRows);
                          }}
                        >
                          <SelectTrigger className="w-[160px]" data-testid={`select-section-${sectionIndex}-matrix-row-type-${qIndex}-${rowIdx}`}>
                            <SelectValue placeholder="Input type" />
                          </SelectTrigger>
                          <SelectContent>
                            {matrixInputTypeOptions.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            const updatedRows = (field.value || []).filter((_: unknown, i: number) => i !== rowIdx);
                            field.onChange(updatedRows);
                          }}
                          data-testid={`button-section-${sectionIndex}-delete-matrix-row-${qIndex}-${rowIdx}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const currentRows = field.value || [];
                        field.onChange([
                          ...currentRows,
                          { id: `row-${currentRows.length}`, label: "", inputType: "radio" }
                        ]);
                      }}
                      data-testid={`button-section-${sectionIndex}-add-matrix-row-${qIndex}`}
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add Row
                    </Button>
                  </div>
                </FormItem>
              )}
            />
          )}

          {(questionType === "multiple_choice" || questionType === "checkbox") && (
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

          {(questionType === "multiple_choice" || questionType === "checkbox" || questionType === "yes_no" || questionType === "yes_no_partial") && (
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
  );
}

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
      enableTestMode: false,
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
        enableTestMode: survey.enableTestMode ?? false,
        sections: survey.sections?.map((s, i) => ({
          id: s.id,
          title: s.title,
          description: s.description || "",
          orderIndex: i,
          isEnabled: s.isEnabled ?? true,
          isCollapsed: s.isCollapsed ?? false,
          parentSectionId: s.parentSectionId || null,
          questions: s.questions?.map((q, j) => ({
            id: q.id,
            questionText: q.questionText,
            helpText: q.helpText || "",
            questionType: q.questionType,
            options: q.options || [],
            matrixRows: q.matrixRows || [],
            matrixLayout: q.matrixLayout || "standard",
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
          matrixLayout: q.matrixLayout || "standard",
          allowOther: q.allowOther || false,
          hasFollowUp: q.hasFollowUp || false,
          followUpTrigger: q.followUpTrigger || "",
          followUpLabel: q.followUpLabel || "",
          isRequired: q.isRequired ?? true,
          orderIndex: i,
        })) || [],
      });
      // Load expanded/collapsed state from saved isCollapsed values
      const expanded: Record<number, boolean> = {};
      survey.sections?.forEach((s, i) => { expanded[i] = !(s.isCollapsed ?? false); });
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

  const addSection = (parentSectionId: string | null = null) => {
    const newIndex = sectionFields.length;
    appendSection({
      title: "",
      description: "",
      orderIndex: newIndex,
      isEnabled: true,
      isCollapsed: false,
      parentSectionId: parentSectionId,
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
    const newExpanded = !expandedSections[index];
    setExpandedSections(prev => ({ ...prev, [index]: newExpanded }));
    // Save collapsed state to form so it persists when saved
    form.setValue(`sections.${index}.isCollapsed`, !newExpanded);
  };

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Handle section reordering
  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const sections = form.getValues("sections");
      const oldIndex = sections.findIndex((_, i) => `section-${i}` === active.id);
      const newIndex = sections.findIndex((_, i) => `section-${i}` === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        const newSections = arrayMove(sections, oldIndex, newIndex).map((s, i) => ({
          ...s,
          orderIndex: i,
        }));
        form.setValue("sections", newSections);
        // Update expanded sections mapping
        const newExpanded: Record<number, boolean> = {};
        Object.entries(expandedSections).forEach(([key, value]) => {
          const oldIdx = parseInt(key);
          if (oldIdx === oldIndex) {
            newExpanded[newIndex] = value;
          } else if (oldIdx > oldIndex && oldIdx <= newIndex) {
            newExpanded[oldIdx - 1] = value;
          } else if (oldIdx < oldIndex && oldIdx >= newIndex) {
            newExpanded[oldIdx + 1] = value;
          } else {
            newExpanded[oldIdx] = value;
          }
        });
        setExpandedSections(newExpanded);
      }
    }
  };

  // Handle question reordering within a section
  const handleQuestionDragEnd = (sectionIndex: number) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const questions = form.getValues(`sections.${sectionIndex}.questions`) || [];
      const oldIndex = questions.findIndex((_, i) => `section-${sectionIndex}-question-${i}` === active.id);
      const newIndex = questions.findIndex((_, i) => `section-${sectionIndex}-question-${i}` === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        const newQuestions = arrayMove(questions, oldIndex, newIndex).map((q, i) => ({
          ...q,
          orderIndex: i,
        }));
        form.setValue(`sections.${sectionIndex}.questions`, newQuestions);
      }
    }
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
                    onClick={() => addSection()}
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
                    <Button type="button" variant="outline" onClick={() => addSection()}>
                      <FolderPlus className="h-4 w-4 mr-2" />
                      Add Section
                    </Button>
                  </div>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleSectionDragEnd}
                  >
                    <SortableContext
                      items={sectionFields.map((_, i) => `section-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-4">
                        {sectionFields.map((section, sectionIndex) => {
                          const sectionData = form.watch(`sections.${sectionIndex}`);
                          const isSubsection = !!sectionData?.parentSectionId;
                          const allSectionsData = sectionFields.map((_, i) => {
                            const dbId = form.watch(`sections.${i}.id`);
                            return {
                              id: dbId || `temp-section-${i}`,
                              title: form.watch(`sections.${i}.title`) || '',
                              parentSectionId: form.watch(`sections.${i}.parentSectionId`),
                            };
                          });
                          
                          return (
                            <SortableSection
                              key={section.id}
                              id={`section-${sectionIndex}`}
                              sectionIndex={sectionIndex}
                              form={form}
                              sensors={sensors}
                              expandedSections={expandedSections}
                              toggleSection={toggleSection}
                              removeSection={removeSection}
                              addQuestionToSection={addQuestionToSection}
                              removeQuestionFromSection={removeQuestionFromSection}
                              handleQuestionDragEnd={handleQuestionDragEnd}
                              questionTypes={questionTypes}
                              addSubsection={(parentId) => addSection(parentId)}
                              allSections={allSectionsData}
                              isSubsection={isSubsection}
                            />
                          );
                        })}
                      </div>
                    </SortableContext>
                  </DndContext>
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
                                name={`questions.${index}.matrixLayout`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Matrix Layout</FormLabel>
                                    <Select
                                      value={(field.value as string) || "standard"}
                                      onValueChange={field.onChange}
                                    >
                                      <SelectTrigger data-testid={`select-matrix-layout-${index}`}>
                                        <SelectValue placeholder="Select layout" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="standard">Standard (Rows on left, Columns on top)</SelectItem>
                                        <SelectItem value="transposed">Transposed (Columns on left, Rows on top)</SelectItem>
                                      </SelectContent>
                                    </Select>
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
                                    <FormLabel className="text-xs">Matrix Rows</FormLabel>
                                    <div className="space-y-2">
                                      {(field.value || []).map((row: { id: string; label: string; inputType?: string }, rowIdx: number) => (
                                        <div key={row.id} className="flex items-center gap-2 p-2 border rounded-md bg-muted/30">
                                          <Input
                                            placeholder="Row label"
                                            value={row.label}
                                            onChange={(e) => {
                                              const updatedRows = [...(field.value || [])];
                                              updatedRows[rowIdx] = { ...updatedRows[rowIdx], label: e.target.value };
                                              field.onChange(updatedRows);
                                            }}
                                            className="flex-1"
                                            data-testid={`input-matrix-row-label-${index}-${rowIdx}`}
                                          />
                                          <Select
                                            value={row.inputType || "radio"}
                                            onValueChange={(value) => {
                                              const updatedRows = [...(field.value || [])];
                                              updatedRows[rowIdx] = { ...updatedRows[rowIdx], inputType: value as MatrixInputType };
                                              field.onChange(updatedRows);
                                            }}
                                          >
                                            <SelectTrigger className="w-[160px]" data-testid={`select-matrix-row-type-${index}-${rowIdx}`}>
                                              <SelectValue placeholder="Input type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {matrixInputTypeOptions.map((opt) => (
                                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => {
                                              const updatedRows = (field.value || []).filter((_: unknown, i: number) => i !== rowIdx);
                                              field.onChange(updatedRows);
                                            }}
                                            data-testid={`button-delete-matrix-row-${index}-${rowIdx}`}
                                          >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                          </Button>
                                        </div>
                                      ))}
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          const currentRows = field.value || [];
                                          field.onChange([
                                            ...currentRows,
                                            { id: `row-${currentRows.length}`, label: "", inputType: "radio" }
                                          ]);
                                        }}
                                        data-testid={`button-add-matrix-row-${index}`}
                                      >
                                        <Plus className="h-4 w-4 mr-1" /> Add Row
                                      </Button>
                                    </div>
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
                  <FormField
                    control={form.control}
                    name="enableTestMode"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="flex items-center gap-2">
                            <FlaskConical className="h-4 w-4 text-orange-500" />
                            Test Mode
                          </FormLabel>
                          <FormDescription className="text-xs">
                            Show button to populate test data
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-test-mode"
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
