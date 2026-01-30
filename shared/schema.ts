import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, integer, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";

// Surveys table - each survey can have custom branding
export const surveys = pgTable("surveys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  introductionTitle: text("introduction_title"),
  introductionText: text("introduction_text"),
  estimatedTime: integer("estimated_time").default(5),
  logoUrl: text("logo_url"),
  isActive: boolean("is_active").default(true),
  aiScoringEnabled: boolean("ai_scoring_enabled").default(false),
  enableTestMode: boolean("enable_test_mode").default(false),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Survey sections for grouping questions
export const surveySections = pgTable("survey_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  orderIndex: integer("order_index").notNull(),
  isEnabled: boolean("is_enabled").default(true), // Toggle to hide section during survey filling
  isCollapsed: boolean("is_collapsed").default(false), // Toggle to collapse section in survey designer
  parentSectionId: varchar("parent_section_id"), // For subsections - references parent section
  createdAt: timestamp("created_at").defaultNow(),
});

// Question types enum values
export const questionTypes = [
  "text",           // Short text input
  "textarea",       // Long text input  
  "number",         // Numeric input
  "rating",         // 1-5 rating scale
  "multiple_choice", // Single select (radio buttons)
  "checkbox",       // Multi-select (checkboxes)
  "yes_no",         // Yes/No radio
  "yes_no_partial", // Yes/No/Partial radio
  "matrix",         // Grid/table with rows and columns
] as const;
export type QuestionType = typeof questionTypes[number];

// Matrix row input types
export const matrixInputTypes = ["radio", "checkbox", "number", "text"] as const;
export type MatrixInputType = typeof matrixInputTypes[number];

// Matrix layout types
export const matrixLayoutTypes = ["standard", "transposed"] as const;
export type MatrixLayoutType = typeof matrixLayoutTypes[number];

// Matrix row configuration for matrix questions
export type MatrixRow = {
  id: string;
  label: string;
  inputType?: MatrixInputType; // Type of input for this row (defaults to "radio")
};

// Questions table
export const questions = pgTable("questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  sectionId: varchar("section_id").references(() => surveySections.id, { onDelete: "set null" }),
  questionText: text("question_text").notNull(),
  helpText: text("help_text"), // Optional help/description text
  questionType: text("question_type").notNull().$type<QuestionType>(),
  options: jsonb("options").$type<string[]>(), // Column headers for matrix, options for choice questions
  matrixRows: jsonb("matrix_rows").$type<MatrixRow[]>(), // Rows for matrix questions
  matrixLayout: text("matrix_layout").$type<MatrixLayoutType>().default("standard"), // Layout: standard (rows left, cols top) or transposed (cols left, rows top)
  allowOther: boolean("allow_other").default(false), // Show "Other" option with free text for choice questions
  hasFollowUp: boolean("has_follow_up").default(false), // Show follow-up text field when specific option selected
  followUpTrigger: text("follow_up_trigger"), // Which option triggers the follow-up (e.g., "No", "Other")
  followUpLabel: text("follow_up_label"), // Label for the follow-up text field
  isRequired: boolean("is_required").default(true),
  orderIndex: integer("order_index").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Survey responses table
export const surveyResponses = pgTable("survey_responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  respondentEmail: text("respondent_email").notNull(),
  respondentName: text("respondent_name"),
  answers: jsonb("answers").$type<Record<string, string | string[] | number | Record<string, string | string[]>>>().notNull(),
  aiScore: integer("ai_score"),
  aiAnalysis: text("ai_analysis"),
  status: text("status").default("completed").$type<"draft" | "completed">(),
  invitationToken: varchar("invitation_token"),
  currentStep: integer("current_step").default(0),
  completedAt: timestamp("completed_at").defaultNow(),
}, (table) => [
  index("idx_response_survey").on(table.surveyId),
  index("idx_response_email").on(table.respondentEmail),
  index("idx_response_token").on(table.invitationToken),
]);

// Email invitations table
export const emailInvitations = pgTable("email_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  uniqueToken: varchar("unique_token").notNull().default(sql`gen_random_uuid()`),
  pin: varchar("pin", { length: 6 }).notNull().default(sql`lpad(floor(random() * 1000000)::text, 6, '0')`),
  sentAt: timestamp("sent_at"),
  status: text("status").default("pending").$type<"pending" | "sent" | "failed" | "link_only">(),
  createdAt: timestamp("created_at").defaultNow(),
});

// User roles for admin access
export const userRoles = pgTable("user_roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  role: text("role").notNull().default("user").$type<"user" | "admin" | "elevated">(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const surveysRelations = relations(surveys, ({ many }) => ({
  sections: many(surveySections),
  questions: many(questions),
  responses: many(surveyResponses),
  invitations: many(emailInvitations),
}));

export const surveySectionsRelations = relations(surveySections, ({ one, many }) => ({
  survey: one(surveys, {
    fields: [surveySections.surveyId],
    references: [surveys.id],
  }),
  questions: many(questions),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  survey: one(surveys, {
    fields: [questions.surveyId],
    references: [surveys.id],
  }),
  section: one(surveySections, {
    fields: [questions.sectionId],
    references: [surveySections.id],
  }),
}));

export const surveyResponsesRelations = relations(surveyResponses, ({ one }) => ({
  survey: one(surveys, {
    fields: [surveyResponses.surveyId],
    references: [surveys.id],
  }),
}));

export const emailInvitationsRelations = relations(emailInvitations, ({ one }) => ({
  survey: one(surveys, {
    fields: [emailInvitations.surveyId],
    references: [surveys.id],
  }),
}));

// Insert schemas
export const insertSurveySchema = createInsertSchema(surveys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSurveySectionSchema = createInsertSchema(surveySections).omit({
  id: true,
  createdAt: true,
});

export const insertQuestionSchema = createInsertSchema(questions).omit({
  id: true,
  createdAt: true,
});

export const insertSurveyResponseSchema = createInsertSchema(surveyResponses).omit({
  id: true,
  completedAt: true,
});

export const insertEmailInvitationSchema = createInsertSchema(emailInvitations).omit({
  id: true,
  createdAt: true,
});

export const insertUserRoleSchema = createInsertSchema(userRoles).omit({
  id: true,
  createdAt: true,
});

// Types
export type Survey = typeof surveys.$inferSelect;
export type InsertSurvey = z.infer<typeof insertSurveySchema>;
export type SurveySection = typeof surveySections.$inferSelect;
export type InsertSurveySection = z.infer<typeof insertSurveySectionSchema>;
export type Question = typeof questions.$inferSelect;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type SurveyResponse = typeof surveyResponses.$inferSelect;
export type InsertSurveyResponse = z.infer<typeof insertSurveyResponseSchema>;
export type EmailInvitation = typeof emailInvitations.$inferSelect;
export type InsertEmailInvitation = z.infer<typeof insertEmailInvitationSchema>;
export type UserRole = typeof userRoles.$inferSelect;
export type InsertUserRole = z.infer<typeof insertUserRoleSchema>;

// App settings table for storing configuration like API keys
export const appSettings = pgTable("app_settings", {
  key: varchar("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type AppSetting = typeof appSettings.$inferSelect;

// LLM Analysis History table
export const llmAnalyses = pgTable("llm_analyses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  instructions: text("instructions"),
  result: text("result").notNull(),
  responseCount: integer("response_count").notNull(),
  tokensUsed: integer("tokens_used"),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertLLMAnalysisSchema = createInsertSchema(llmAnalyses).omit({
  id: true,
  createdAt: true,
});

export type LLMAnalysis = typeof llmAnalyses.$inferSelect;
export type InsertLLMAnalysis = z.infer<typeof insertLLMAnalysisSchema>;

// Section with questions type
export type SectionWithQuestions = SurveySection & {
  questions: Question[];
  subsections?: SectionWithQuestions[]; // Nested subsections
};

// Survey with sections and questions type
export type SurveyWithQuestions = Survey & {
  sections: SectionWithQuestions[]; // Top-level sections (parentSectionId is null)
  questions: Question[]; // Questions without a section
};
