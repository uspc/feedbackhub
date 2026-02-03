import {
  surveys,
  surveySections,
  questions,
  surveyResponses,
  emailInvitations,
  userRoles,
  appSettings,
  llmAnalyses,
  type Survey,
  type InsertSurvey,
  type SurveySection,
  type InsertSurveySection,
  type Question,
  type InsertQuestion,
  type SurveyResponse,
  type InsertSurveyResponse,
  type EmailInvitation,
  type InsertEmailInvitation,
  type UserRole,
  type InsertUserRole,
  type SurveyWithQuestions,
  type SectionWithQuestions,
  type LLMAnalysis,
  type InsertLLMAnalysis,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, inArray } from "drizzle-orm";

export interface IStorage {
  // Surveys
  getSurvey(id: string): Promise<Survey | undefined>;
  getSurveyWithQuestions(id: string): Promise<SurveyWithQuestions | undefined>;
  getSurveys(createdBy?: string): Promise<Survey[]>;
  createSurvey(survey: InsertSurvey): Promise<Survey>;
  updateSurvey(id: string, survey: Partial<InsertSurvey>): Promise<Survey | undefined>;
  deleteSurvey(id: string): Promise<boolean>;

  // Sections
  getSections(surveyId: string): Promise<SurveySection[]>;
  createSection(section: InsertSurveySection): Promise<SurveySection>;
  updateSection(id: string, section: Partial<InsertSurveySection>): Promise<SurveySection | undefined>;
  deleteSection(id: string): Promise<boolean>;
  deleteSectionsBySurvey(surveyId: string): Promise<boolean>;

  // Questions
  getQuestions(surveyId: string): Promise<Question[]>;
  createQuestion(question: InsertQuestion): Promise<Question>;
  updateQuestion(id: string, question: Partial<InsertQuestion>): Promise<Question | undefined>;
  deleteQuestion(id: string): Promise<boolean>;
  deleteQuestionsBySurvey(surveyId: string): Promise<boolean>;

  // Responses
  getResponse(id: string): Promise<SurveyResponse | undefined>;
  getResponses(surveyId?: string): Promise<SurveyResponse[]>;
  getResponseByToken(surveyId: string, token: string): Promise<SurveyResponse | undefined>;
  createResponse(response: InsertSurveyResponse): Promise<SurveyResponse>;
  updateResponse(id: string, response: Partial<InsertSurveyResponse>): Promise<SurveyResponse | undefined>;
  saveDraftResponse(surveyId: string, token: string, data: { email: string; name?: string; answers: Record<string, any>; currentStep: number }): Promise<SurveyResponse>;

  // Email Invitations
  getInvitations(surveyId: string): Promise<EmailInvitation[]>;
  getInvitationByToken(token: string): Promise<EmailInvitation | undefined>;
  createInvitation(invitation: InsertEmailInvitation): Promise<EmailInvitation>;
  updateInvitation(id: string, invitation: Partial<InsertEmailInvitation>): Promise<EmailInvitation | undefined>;

  // User Roles
  getUserRole(userId: string): Promise<UserRole | undefined>;
  setUserRole(role: InsertUserRole): Promise<UserRole>;
  isElevatedUser(userId: string): Promise<boolean>;
  countUserRoles(): Promise<number>;

  // App Settings
  getSetting(key: string): Promise<string | undefined>;
  setSetting(key: string, value: string): Promise<void>;
  getSettings(keys: string[]): Promise<Record<string, string>>;

  // LLM Analyses
  getLLMAnalyses(surveyId?: string): Promise<LLMAnalysis[]>;
  getLLMAnalysis(id: string): Promise<LLMAnalysis | undefined>;
  createLLMAnalysis(analysis: InsertLLMAnalysis): Promise<LLMAnalysis>;
  deleteLLMAnalysis(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // Surveys
  async getSurvey(id: string): Promise<Survey | undefined> {
    const [survey] = await db.select().from(surveys).where(eq(surveys.id, id));
    return survey;
  }

  async getSurveyWithQuestions(id: string): Promise<SurveyWithQuestions | undefined> {
    const [survey] = await db.select().from(surveys).where(eq(surveys.id, id));
    if (!survey) return undefined;

    // Get all sections for this survey
    const surveySectionsList = await db
      .select()
      .from(surveySections)
      .where(eq(surveySections.surveyId, id))
      .orderBy(surveySections.orderIndex);

    // Get all questions for this survey
    const allQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.surveyId, id))
      .orderBy(questions.orderIndex);

    // Group questions by section
    const sectionsWithQuestions: SectionWithQuestions[] = surveySectionsList.map(section => ({
      ...section,
      questions: allQuestions.filter(q => q.sectionId === section.id),
    }));

    // Questions without a section
    const unsectionedQuestions = allQuestions.filter(q => !q.sectionId);

    return { ...survey, sections: sectionsWithQuestions, questions: unsectionedQuestions };
  }

  async getSurveys(createdBy?: string): Promise<Survey[]> {
    if (createdBy) {
      return db
        .select()
        .from(surveys)
        .where(eq(surveys.createdBy, createdBy))
        .orderBy(desc(surveys.createdAt));
    }
    return db.select().from(surveys).orderBy(desc(surveys.createdAt));
  }

  async createSurvey(survey: InsertSurvey): Promise<Survey> {
    const [created] = await db.insert(surveys).values(survey).returning();
    return created;
  }

  async updateSurvey(id: string, survey: Partial<InsertSurvey>): Promise<Survey | undefined> {
    const [updated] = await db
      .update(surveys)
      .set({ ...survey, updatedAt: new Date() })
      .where(eq(surveys.id, id))
      .returning();
    return updated;
  }

  async deleteSurvey(id: string): Promise<boolean> {
    const result = await db.delete(surveys).where(eq(surveys.id, id));
    return true;
  }

  // Sections
  async getSections(surveyId: string): Promise<SurveySection[]> {
    return db
      .select()
      .from(surveySections)
      .where(eq(surveySections.surveyId, surveyId))
      .orderBy(surveySections.orderIndex);
  }

  async createSection(section: InsertSurveySection): Promise<SurveySection> {
    const [created] = await db.insert(surveySections).values(section).returning();
    return created;
  }

  async updateSection(id: string, section: Partial<InsertSurveySection>): Promise<SurveySection | undefined> {
    const [updated] = await db
      .update(surveySections)
      .set(section)
      .where(eq(surveySections.id, id))
      .returning();
    return updated;
  }

  async deleteSection(id: string): Promise<boolean> {
    await db.delete(surveySections).where(eq(surveySections.id, id));
    return true;
  }

  async deleteSectionsBySurvey(surveyId: string): Promise<boolean> {
    await db.delete(surveySections).where(eq(surveySections.surveyId, surveyId));
    return true;
  }

  // Questions
  async getQuestions(surveyId: string): Promise<Question[]> {
    return db
      .select()
      .from(questions)
      .where(eq(questions.surveyId, surveyId))
      .orderBy(questions.orderIndex);
  }

  async createQuestion(question: InsertQuestion): Promise<Question> {
    const [created] = await db.insert(questions).values(question).returning();
    return created;
  }

  async updateQuestion(id: string, question: Partial<InsertQuestion>): Promise<Question | undefined> {
    const [updated] = await db
      .update(questions)
      .set(question)
      .where(eq(questions.id, id))
      .returning();
    return updated;
  }

  async deleteQuestion(id: string): Promise<boolean> {
    await db.delete(questions).where(eq(questions.id, id));
    return true;
  }

  async deleteQuestionsBySurvey(surveyId: string): Promise<boolean> {
    await db.delete(questions).where(eq(questions.surveyId, surveyId));
    return true;
  }

  // Responses
  async getResponse(id: string): Promise<SurveyResponse | undefined> {
    const [response] = await db
      .select()
      .from(surveyResponses)
      .where(eq(surveyResponses.id, id));
    return response;
  }

  async getResponses(surveyId?: string): Promise<SurveyResponse[]> {
    if (surveyId) {
      return db
        .select()
        .from(surveyResponses)
        .where(eq(surveyResponses.surveyId, surveyId))
        .orderBy(desc(surveyResponses.completedAt));
    }
    return db.select().from(surveyResponses).orderBy(desc(surveyResponses.completedAt));
  }

  async createResponse(response: InsertSurveyResponse): Promise<SurveyResponse> {
    const [created] = await db.insert(surveyResponses).values(response).returning();
    return created;
  }

  async updateResponse(id: string, response: Partial<InsertSurveyResponse>): Promise<SurveyResponse | undefined> {
    const [updated] = await db
      .update(surveyResponses)
      .set(response)
      .where(eq(surveyResponses.id, id))
      .returning();
    return updated;
  }

  async getResponseByToken(surveyId: string, token: string): Promise<SurveyResponse | undefined> {
    const [response] = await db
      .select()
      .from(surveyResponses)
      .where(and(
        eq(surveyResponses.surveyId, surveyId),
        eq(surveyResponses.invitationToken, token)
      ))
      .limit(1);
    return response;
  }

  async saveDraftResponse(
    surveyId: string,
    token: string,
    data: { email: string; name?: string; answers: Record<string, any>; currentStep: number }
  ): Promise<SurveyResponse> {
    const existing = await this.getResponseByToken(surveyId, token);
    
    if (existing) {
      const [updated] = await db
        .update(surveyResponses)
        .set({
          respondentEmail: data.email,
          respondentName: data.name || null,
          answers: data.answers,
          currentStep: data.currentStep,
        })
        .where(eq(surveyResponses.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(surveyResponses)
        .values({
          surveyId,
          respondentEmail: data.email,
          respondentName: data.name || null,
          answers: data.answers,
          status: "draft",
          invitationToken: token,
          currentStep: data.currentStep,
          completedAt: null,
        })
        .returning();
      return created;
    }
  }

  // Email Invitations
  async getInvitations(surveyId: string): Promise<EmailInvitation[]> {
    return db
      .select()
      .from(emailInvitations)
      .where(eq(emailInvitations.surveyId, surveyId))
      .orderBy(desc(emailInvitations.createdAt));
  }

  async getInvitationByToken(token: string): Promise<EmailInvitation | undefined> {
    const [invitation] = await db
      .select()
      .from(emailInvitations)
      .where(eq(emailInvitations.uniqueToken, token))
      .limit(1);
    return invitation;
  }

  async createInvitation(invitation: InsertEmailInvitation): Promise<EmailInvitation> {
    const [created] = await db.insert(emailInvitations).values(invitation).returning();
    return created;
  }

  async updateInvitation(id: string, invitation: Partial<InsertEmailInvitation>): Promise<EmailInvitation | undefined> {
    const [updated] = await db
      .update(emailInvitations)
      .set(invitation)
      .where(eq(emailInvitations.id, id))
      .returning();
    return updated;
  }

  // User Roles
  async getUserRole(userId: string): Promise<UserRole | undefined> {
    const [role] = await db.select().from(userRoles).where(eq(userRoles.userId, userId));
    return role;
  }

  async setUserRole(role: InsertUserRole): Promise<UserRole> {
    const existing = await this.getUserRole(role.userId);
    if (existing) {
      const [updated] = await db
        .update(userRoles)
        .set(role)
        .where(eq(userRoles.userId, role.userId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userRoles).values(role).returning();
    return created;
  }

  async isElevatedUser(userId: string): Promise<boolean> {
    const role = await this.getUserRole(userId);
    return role?.role === "admin" || role?.role === "elevated";
  }

  async countUserRoles(): Promise<number> {
    const result = await db.select().from(userRoles);
    return result.length;
  }

  // App Settings
  async getSetting(key: string): Promise<string | undefined> {
    const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, key));
    return setting?.value;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await db
      .insert(appSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value, updatedAt: new Date() },
      });
  }

  async getSettings(keys: string[]): Promise<Record<string, string>> {
    if (keys.length === 0) return {};
    const settings = await db
      .select()
      .from(appSettings)
      .where(inArray(appSettings.key, keys));
    const result: Record<string, string> = {};
    for (const setting of settings) {
      result[setting.key] = setting.value;
    }
    return result;
  }

  // LLM Analyses
  async getLLMAnalyses(surveyId?: string): Promise<LLMAnalysis[]> {
    if (surveyId) {
      return db
        .select()
        .from(llmAnalyses)
        .where(eq(llmAnalyses.surveyId, surveyId))
        .orderBy(desc(llmAnalyses.createdAt));
    }
    return db.select().from(llmAnalyses).orderBy(desc(llmAnalyses.createdAt));
  }

  async getLLMAnalysis(id: string): Promise<LLMAnalysis | undefined> {
    const [analysis] = await db
      .select()
      .from(llmAnalyses)
      .where(eq(llmAnalyses.id, id))
      .limit(1);
    return analysis;
  }

  async createLLMAnalysis(analysis: InsertLLMAnalysis): Promise<LLMAnalysis> {
    const [created] = await db.insert(llmAnalyses).values(analysis).returning();
    return created;
  }

  async deleteLLMAnalysis(id: string): Promise<boolean> {
    const result = await db
      .delete(llmAnalyses)
      .where(eq(llmAnalyses.id, id))
      .returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
