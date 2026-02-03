import type { Express, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { scoreSurveyResponse } from "./services/aiScoring";
import { generateSurveyReport, generateLLMAnalysisReport } from "./services/pdfReport";
import { sendSurveyInvitation, sendReportEmail } from "./services/emailService";
import { generateCSV } from "./services/csvExport";
import { createITOperationsSurvey } from "./seeds/itOperationsSurvey";
import { encrypt, decrypt, isEncrypted } from "./encryption";
import {
  insertSurveySchema,
  insertQuestionSchema,
  insertSurveyResponseSchema,
  insertSurveySectionSchema,
} from "@shared/schema";
import { z } from "zod";

async function getDecryptedApiKey(): Promise<string | undefined> {
  if (process.env.OPENAI_API_KEY) {
    return process.env.OPENAI_API_KEY;
  }
  
  const setting = await storage.getSetting("OPENAI_API_KEY");
  if (!setting) return undefined;
  
  try {
    if (isEncrypted(setting)) {
      return decrypt(setting);
    }
    return setting;
  } catch {
    return undefined;
  }
}

// Middleware to check if user has elevated permissions (admin or elevated role)
const isElevatedUser: RequestHandler = async (req: any, res, next) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const isElevated = await storage.isElevatedUser(userId);
    if (isElevated) {
      return next();
    }

    // Check if this is the first user (no roles exist yet) - bootstrap scenario
    const existingRole = await storage.getUserRole(userId);
    if (!existingRole) {
      const allRolesCount = await storage.countUserRoles();
      if (allRolesCount === 0) {
        // This is the very first user - grant admin access
        await storage.setUserRole({ userId, role: "admin" });
        return next();
      }
      // Not the first user, assign default user role
      await storage.setUserRole({ userId, role: "user" });
    }

    return res.status(403).json({ error: "Insufficient permissions. Admin or elevated access required." });
  } catch (error) {
    console.error("Role check error:", error);
    return res.status(500).json({ error: "Failed to verify permissions" });
  }
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication (must be before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  // Setup object storage routes
  registerObjectStorageRoutes(app);

  // Dashboard stats
  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const surveys = await storage.getSurveys();
      const responses = await storage.getResponses();

      const stats = {
        totalSurveys: surveys.length,
        totalResponses: responses.length,
        emailsSent: 0,
        avgCompletionRate: responses.length > 0 ? 75 : 0,
      };

      res.json(stats);
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ error: "Failed to get dashboard stats" });
    }
  });

  // Survey CRUD
  app.get("/api/surveys", isAuthenticated, async (req: any, res) => {
    try {
      const surveys = await storage.getSurveys();
      res.json(surveys);
    } catch (error) {
      console.error("Get surveys error:", error);
      res.status(500).json({ error: "Failed to get surveys" });
    }
  });

  app.get("/api/surveys/:id", isAuthenticated, async (req, res) => {
    try {
      const survey = await storage.getSurveyWithQuestions(req.params.id);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }
      res.json(survey);
    } catch (error) {
      console.error("Get survey error:", error);
      res.status(500).json({ error: "Failed to get survey" });
    }
  });

  // Public survey endpoint (for respondents)
  app.get("/api/surveys/:id/public", async (req, res) => {
    try {
      const survey = await storage.getSurveyWithQuestions(req.params.id);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }
      res.json(survey);
    } catch (error) {
      console.error("Get public survey error:", error);
      res.status(500).json({ error: "Failed to get survey" });
    }
  });

  // Validate token and PIN for survey access
  app.post("/api/surveys/:id/validate-access", async (req, res) => {
    try {
      const { token, pin } = req.body;
      const surveyId = req.params.id;

      if (!token || !pin) {
        return res.status(400).json({ error: "Token and PIN are required" });
      }

      const invitation = await storage.getInvitationByToken(token);
      
      if (!invitation) {
        return res.status(401).json({ error: "Invalid access token" });
      }

      if (invitation.surveyId !== surveyId) {
        return res.status(401).json({ error: "Token does not match this survey" });
      }

      if (invitation.pin !== pin) {
        return res.status(401).json({ error: "Invalid PIN" });
      }

      res.json({ 
        valid: true, 
        email: invitation.email,
        message: "Access granted" 
      });
    } catch (error) {
      console.error("Validate access error:", error);
      res.status(500).json({ error: "Failed to validate access" });
    }
  });

  // Get draft response by token
  app.get("/api/surveys/:id/draft", async (req, res) => {
    try {
      const { token } = req.query;
      const surveyId = req.params.id;

      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Token is required" });
      }

      const response = await storage.getResponseByToken(surveyId, token);
      
      if (!response) {
        return res.json({ draft: null });
      }

      res.json({ 
        draft: {
          email: response.respondentEmail,
          name: response.respondentName,
          answers: response.answers,
          currentStep: response.currentStep || 0,
          status: response.status,
        }
      });
    } catch (error) {
      console.error("Get draft error:", error);
      res.status(500).json({ error: "Failed to get draft" });
    }
  });

  // Save draft response
  app.post("/api/surveys/:id/draft", async (req, res) => {
    try {
      const { token, email, name, answers, currentStep } = req.body;
      const surveyId = req.params.id;

      if (!token) {
        return res.status(400).json({ error: "Token is required" });
      }

      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Verify token is valid for this survey
      const invitation = await storage.getInvitationByToken(token);
      if (!invitation || invitation.surveyId !== surveyId) {
        return res.status(401).json({ error: "Invalid token for this survey" });
      }

      const response = await storage.saveDraftResponse(surveyId, token, {
        email,
        name,
        answers: answers || {},
        currentStep: currentStep || 0,
      });

      res.json({ 
        success: true, 
        responseId: response.id,
        message: "Draft saved successfully" 
      });
    } catch (error) {
      console.error("Save draft error:", error);
      res.status(500).json({ error: "Failed to save draft" });
    }
  });

  // LLM Analysis endpoint - analyze selected survey responses with custom prompts
  const llmAnalyzeSchema = z.object({
    surveyId: z.string().min(1, "Survey ID is required"),
    responseIds: z.array(z.string()).min(1, "At least one response ID is required"),
    prompt: z.string().min(1, "Prompt is required"),
    instructions: z.string().optional(),
  });

  app.post("/api/llm/analyze", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const parseResult = llmAnalyzeSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          success: false, 
          error: parseResult.error.errors.map(e => e.message).join(", ")
        });
      }
      
      const { surveyId, responseIds, prompt, instructions } = parseResult.data;

      // Check for API key (encrypted in database)
      const apiKey = await getDecryptedApiKey();
      if (!apiKey) {
        return res.status(400).json({ success: false, error: "OpenAI API key not configured. Please add it in Settings." });
      }

      // Get the survey and its questions
      const survey = await storage.getSurvey(surveyId);
      if (!survey) {
        return res.status(404).json({ success: false, error: "Survey not found" });
      }

      const questions = await storage.getQuestions(surveyId);
      
      // Get the selected responses
      const allResponses = await storage.getResponses(surveyId);
      const selectedResponses = allResponses.filter((r) => responseIds.includes(r.id));

      if (selectedResponses.length === 0) {
        return res.status(400).json({ success: false, error: "No matching responses found" });
      }

      // Format the data for the LLM
      const formattedData = selectedResponses.map((response, index) => {
        const answersFormatted = questions.map((q) => {
          const answer = response.answers[q.id];
          return `Q: ${q.questionText}\nA: ${typeof answer === 'object' ? JSON.stringify(answer) : answer || 'No answer'}`;
        }).join('\n\n');

        return `--- Response ${index + 1} (${response.respondentEmail}) ---\n${answersFormatted}`;
      }).join('\n\n');

      // Import OpenAI and get LLM configuration
      const OpenAI = (await import("openai")).default;
      const { defaultLLMConfig, llmConfigKeys } = await import("./config/llmDefaults");
      const savedSettings = await storage.getSettings([...llmConfigKeys]);
      
      // Build effective config (saved values override defaults)
      const llmConfig = {
        model: savedSettings["llm_model"] || defaultLLMConfig.model,
        maxTokens: parseInt(savedSettings["llm_max_tokens"]) || defaultLLMConfig.maxTokens,
        temperature: parseFloat(savedSettings["llm_temperature"]) || defaultLLMConfig.temperature,
        topP: parseFloat(savedSettings["llm_top_p"]) || defaultLLMConfig.topP,
        frequencyPenalty: parseFloat(savedSettings["llm_frequency_penalty"]) || defaultLLMConfig.frequencyPenalty,
        presencePenalty: parseFloat(savedSettings["llm_presence_penalty"]) || defaultLLMConfig.presencePenalty,
      };
      
      const openai = new OpenAI({ apiKey });

      const systemPrompt = `You are an expert survey analyst. You will analyze survey responses and provide insights based on the user's prompt.

Survey: ${survey.title}
${survey.description ? `Description: ${survey.description}` : ''}

${instructions ? `Additional Instructions: ${instructions}` : ''}

Respond with clear, structured analysis.`;

      const userPrompt = `${prompt}

Here are the survey responses to analyze:

${formattedData}`;

      const response = await openai.chat.completions.create({
        model: llmConfig.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: llmConfig.maxTokens,
        temperature: llmConfig.temperature,
        top_p: llmConfig.topP,
        frequency_penalty: llmConfig.frequencyPenalty,
        presence_penalty: llmConfig.presencePenalty,
      });

      const result = response.choices[0]?.message?.content || "No analysis generated";
      const tokensUsed = response.usage?.total_tokens || 0;

      // Save analysis to history
      const savedAnalysis = await storage.createLLMAnalysis({
        surveyId,
        prompt,
        instructions: instructions || null,
        result,
        responseCount: selectedResponses.length,
        tokensUsed,
        createdBy: req.user.claims.sub,
      });

      res.json({ 
        success: true, 
        result,
        tokensUsed,
        analysisId: savedAnalysis.id,
      });
    } catch (error: any) {
      console.error("LLM Analysis error:", error);
      res.status(500).json({ 
        success: false, 
        error: error.message || "Failed to perform LLM analysis" 
      });
    }
  });

  // Get LLM Analysis History
  app.get("/api/llm/analyses", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const surveyId = req.query.surveyId as string | undefined;
      const analyses = await storage.getLLMAnalyses(surveyId);
      res.json(analyses);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get single LLM Analysis
  app.get("/api/llm/analyses/:id", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const analysis = await storage.getLLMAnalysis(req.params.id);
      if (!analysis) {
        return res.status(404).json({ error: "Analysis not found" });
      }
      res.json(analysis);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete LLM Analysis
  app.delete("/api/llm/analyses/:id", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const deleted = await storage.deleteLLMAnalysis(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Analysis not found" });
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Export LLM Analysis as PDF
  app.post("/api/llm/export-pdf", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const { surveyId, analysisResult, prompt, responseCount } = req.body;

      if (!surveyId || !analysisResult || !prompt) {
        return res.status(400).json({ error: "Survey ID, analysis result, and prompt are required" });
      }

      const survey = await storage.getSurvey(surveyId);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }

      const pdfBuffer = await generateLLMAnalysisReport(
        survey,
        analysisResult,
        prompt,
        responseCount || 0
      );

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="llm-analysis-${survey.title.replace(/[^a-z0-9]/gi, '-')}-${Date.now()}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Export LLM Analysis PDF error:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Seed IT Operations Maturity Assessment survey
  app.post("/api/surveys/seed/it-operations", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const surveyId = await createITOperationsSurvey(userId);
      res.json({ success: true, surveyId, message: "IT Operations Maturity Assessment survey created successfully" });
    } catch (error) {
      console.error("Seed IT Operations survey error:", error);
      res.status(500).json({ error: "Failed to create IT Operations survey" });
    }
  });

  app.post("/api/surveys", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const { sections: sectionData, questions: questionData, ...surveyData } = req.body;

      const survey = await storage.createSurvey({
        ...surveyData,
        createdBy: userId,
      });

      // Create sections if provided - two-pass for subsection support
      if (sectionData && Array.isArray(sectionData)) {
        const sectionIdMap: Record<string, string> = {};
        
        // First pass: Create parent sections
        for (let i = 0; i < sectionData.length; i++) {
          const s = sectionData[i];
          if (!s.parentSectionId) {
            const section = await storage.createSection({
              surveyId: survey.id,
              title: s.title,
              description: s.description || null,
              orderIndex: s.orderIndex ?? i,
              isEnabled: s.isEnabled ?? true,
              isCollapsed: s.isCollapsed ?? false,
              parentSectionId: null,
            });
            sectionIdMap[`temp-section-${i}`] = section.id;
            if (s.id) sectionIdMap[s.id] = section.id;
            
            if (s.questions && Array.isArray(s.questions)) {
              for (let j = 0; j < s.questions.length; j++) {
                const q = s.questions[j];
                await storage.createQuestion({
                  surveyId: survey.id,
                  sectionId: section.id,
                  questionText: q.questionText,
                  helpText: q.helpText || null,
                  questionType: q.questionType,
                  options: q.options || [],
                  matrixRows: q.matrixRows || null,
                  matrixLayout: q.matrixLayout || "standard",
                  allowOther: q.allowOther || false,
                  hasFollowUp: q.hasFollowUp || false,
                  followUpTrigger: q.followUpTrigger || null,
                  followUpLabel: q.followUpLabel || null,
                  isRequired: q.isRequired ?? true,
                  orderIndex: j,
                });
              }
            }
          }
        }
        
        // Second pass: Create subsections
        for (let i = 0; i < sectionData.length; i++) {
          const s = sectionData[i];
          if (s.parentSectionId) {
            const realParentId = sectionIdMap[s.parentSectionId] || s.parentSectionId;
            const section = await storage.createSection({
              surveyId: survey.id,
              title: s.title,
              description: s.description || null,
              orderIndex: s.orderIndex ?? i,
              isEnabled: s.isEnabled ?? true,
              isCollapsed: s.isCollapsed ?? false,
              parentSectionId: realParentId,
            });
            
            if (s.questions && Array.isArray(s.questions)) {
              for (let j = 0; j < s.questions.length; j++) {
                const q = s.questions[j];
                await storage.createQuestion({
                  surveyId: survey.id,
                  sectionId: section.id,
                  questionText: q.questionText,
                  helpText: q.helpText || null,
                  questionType: q.questionType,
                  options: q.options || [],
                  matrixRows: q.matrixRows || null,
                  matrixLayout: q.matrixLayout || "standard",
                  allowOther: q.allowOther || false,
                  hasFollowUp: q.hasFollowUp || false,
                  followUpTrigger: q.followUpTrigger || null,
                  followUpLabel: q.followUpLabel || null,
                  isRequired: q.isRequired ?? true,
                  orderIndex: j,
                });
              }
            }
          }
        }
      }

      // Create questions without section if provided
      if (questionData && Array.isArray(questionData)) {
        for (let i = 0; i < questionData.length; i++) {
          const q = questionData[i];
          await storage.createQuestion({
            surveyId: survey.id,
            sectionId: null,
            questionText: q.questionText,
            helpText: q.helpText || null,
            questionType: q.questionType,
            options: q.options || [],
            matrixRows: q.matrixRows || null,
            matrixLayout: q.matrixLayout || "standard",
            allowOther: q.allowOther || false,
            hasFollowUp: q.hasFollowUp || false,
            followUpTrigger: q.followUpTrigger || null,
            followUpLabel: q.followUpLabel || null,
            isRequired: q.isRequired ?? true,
            orderIndex: i,
          });
        }
      }

      const fullSurvey = await storage.getSurveyWithQuestions(survey.id);
      res.status(201).json(fullSurvey);
    } catch (error) {
      console.error("Create survey error:", error);
      res.status(500).json({ error: "Failed to create survey" });
    }
  });

  app.patch("/api/surveys/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { sections: sectionData, questions: questionData, ...surveyData } = req.body;

      const survey = await storage.updateSurvey(req.params.id, surveyData);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }

      // Delete existing sections and questions, then recreate
      await storage.deleteQuestionsBySurvey(survey.id);
      await storage.deleteSectionsBySurvey(survey.id);

      // Create sections if provided - two-pass for subsection support
      if (sectionData && Array.isArray(sectionData)) {
        const sectionIdMap: Record<string, string> = {};
        
        // First pass: Create parent sections
        for (let i = 0; i < sectionData.length; i++) {
          const s = sectionData[i];
          if (!s.parentSectionId) {
            const section = await storage.createSection({
              surveyId: survey.id,
              title: s.title,
              description: s.description || null,
              orderIndex: s.orderIndex ?? i,
              isEnabled: s.isEnabled ?? true,
              isCollapsed: s.isCollapsed ?? false,
              parentSectionId: null,
            });
            sectionIdMap[`temp-section-${i}`] = section.id;
            if (s.id) sectionIdMap[s.id] = section.id;
            
            if (s.questions && Array.isArray(s.questions)) {
              for (let j = 0; j < s.questions.length; j++) {
                const q = s.questions[j];
                await storage.createQuestion({
                  surveyId: survey.id,
                  sectionId: section.id,
                  questionText: q.questionText,
                  helpText: q.helpText || null,
                  questionType: q.questionType,
                  options: q.options || [],
                  matrixRows: q.matrixRows || null,
                  matrixLayout: q.matrixLayout || "standard",
                  allowOther: q.allowOther || false,
                  hasFollowUp: q.hasFollowUp || false,
                  followUpTrigger: q.followUpTrigger || null,
                  followUpLabel: q.followUpLabel || null,
                  isRequired: q.isRequired ?? true,
                  orderIndex: j,
                });
              }
            }
          }
        }
        
        // Second pass: Create subsections
        for (let i = 0; i < sectionData.length; i++) {
          const s = sectionData[i];
          if (s.parentSectionId) {
            const realParentId = sectionIdMap[s.parentSectionId] || s.parentSectionId;
            const section = await storage.createSection({
              surveyId: survey.id,
              title: s.title,
              description: s.description || null,
              orderIndex: s.orderIndex ?? i,
              isEnabled: s.isEnabled ?? true,
              isCollapsed: s.isCollapsed ?? false,
              parentSectionId: realParentId,
            });
            
            if (s.questions && Array.isArray(s.questions)) {
              for (let j = 0; j < s.questions.length; j++) {
                const q = s.questions[j];
                await storage.createQuestion({
                  surveyId: survey.id,
                  sectionId: section.id,
                  questionText: q.questionText,
                  helpText: q.helpText || null,
                  questionType: q.questionType,
                  options: q.options || [],
                  matrixRows: q.matrixRows || null,
                  matrixLayout: q.matrixLayout || "standard",
                  allowOther: q.allowOther || false,
                  hasFollowUp: q.hasFollowUp || false,
                  followUpTrigger: q.followUpTrigger || null,
                  followUpLabel: q.followUpLabel || null,
                  isRequired: q.isRequired ?? true,
                  orderIndex: j,
                });
              }
            }
          }
        }
      }

      // Create questions without section if provided
      if (questionData && Array.isArray(questionData)) {
        for (let i = 0; i < questionData.length; i++) {
          const q = questionData[i];
          await storage.createQuestion({
            surveyId: survey.id,
            sectionId: null,
            questionText: q.questionText,
            helpText: q.helpText || null,
            questionType: q.questionType,
            options: q.options || [],
            matrixRows: q.matrixRows || null,
            matrixLayout: q.matrixLayout || "standard",
            allowOther: q.allowOther || false,
            hasFollowUp: q.hasFollowUp || false,
            followUpTrigger: q.followUpTrigger || null,
            followUpLabel: q.followUpLabel || null,
            isRequired: q.isRequired ?? true,
            orderIndex: i,
          });
        }
      }

      const fullSurvey = await storage.getSurveyWithQuestions(survey.id);
      res.json(fullSurvey);
    } catch (error) {
      console.error("Update survey error:", error);
      res.status(500).json({ error: "Failed to update survey" });
    }
  });

  app.delete("/api/surveys/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteSurvey(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete survey error:", error);
      res.status(500).json({ error: "Failed to delete survey" });
    }
  });

  // Survey Responses - supports both /api/responses?surveyId=X and /api/responses/:surveyId patterns
  app.get("/api/responses/:surveyId", isAuthenticated, async (req, res) => {
    try {
      const surveyId = req.params.surveyId;
      const responses = await storage.getResponses(surveyId === "all" ? undefined : surveyId);

      // Attach survey info to each response
      const surveys = await storage.getSurveys();
      const responsesWithSurvey = responses.map((r) => ({
        ...r,
        survey: surveys.find((s) => s.id === r.surveyId),
      }));

      res.json(responsesWithSurvey);
    } catch (error) {
      console.error("Get responses error:", error);
      res.status(500).json({ error: "Failed to get responses" });
    }
  });
  
  app.get("/api/responses", isAuthenticated, async (req, res) => {
    try {
      const surveyId = req.query.surveyId as string | undefined;
      const responses = await storage.getResponses(surveyId === "all" ? undefined : surveyId);

      // Attach survey info to each response
      const surveys = await storage.getSurveys();
      const responsesWithSurvey = responses.map((r) => ({
        ...r,
        survey: surveys.find((s) => s.id === r.surveyId),
      }));

      res.json(responsesWithSurvey);
    } catch (error) {
      console.error("Get responses error:", error);
      res.status(500).json({ error: "Failed to get responses" });
    }
  });

  app.post("/api/surveys/:id/responses", async (req, res) => {
    try {
      const surveyId = req.params.id;
      const { respondentEmail, respondentName, answers } = req.body;

      const survey = await storage.getSurveyWithQuestions(surveyId);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }

      if (!survey.isActive) {
        return res.status(400).json({ error: "Survey is not active" });
      }

      // Create response
      let response = await storage.createResponse({
        surveyId,
        respondentEmail,
        respondentName,
        answers,
      });

      // AI Scoring (if enabled)
      if (survey.aiScoringEnabled && process.env.OPENAI_API_KEY) {
        try {
          const questions = await storage.getQuestions(surveyId);
          const aiResult = await scoreSurveyResponse(questions, response);
          response = (await storage.updateResponse(response.id, {
            aiScore: aiResult.score,
            aiAnalysis: aiResult.analysis,
          })) as typeof response;
        } catch (aiError) {
          console.error("AI scoring failed:", aiError);
        }
      }

      // Generate and send PDF report
      try {
        const questions = await storage.getQuestions(surveyId);
        const updatedResponse = await storage.getResponse(response.id);
        if (updatedResponse) {
          const pdfBuffer = await generateSurveyReport(survey, questions, updatedResponse);
          await sendReportEmail(respondentEmail, survey, updatedResponse, pdfBuffer);
        }
      } catch (reportError) {
        console.error("Report generation/sending failed:", reportError);
      }

      res.status(201).json(response);
    } catch (error) {
      console.error("Submit response error:", error);
      res.status(500).json({ error: "Failed to submit response" });
    }
  });

  // Email Invitations
  app.get("/api/invitations", isAuthenticated, async (req, res) => {
    try {
      const surveyId = req.query.surveyId as string;
      if (!surveyId) {
        return res.json([]);
      }
      const invitations = await storage.getInvitations(surveyId);
      res.json(invitations);
    } catch (error) {
      console.error("Get invitations error:", error);
      res.status(500).json({ error: "Failed to get invitations" });
    }
  });

  // Get invitations by survey ID (path parameter)
  app.get("/api/invitations/:surveyId", isAuthenticated, async (req, res) => {
    try {
      const { surveyId } = req.params;
      const invitations = await storage.getInvitations(surveyId);
      res.json(invitations);
    } catch (error) {
      console.error("Get invitations error:", error);
      res.status(500).json({ error: "Failed to get invitations" });
    }
  });

  app.post("/api/invitations/send", isAuthenticated, async (req, res) => {
    try {
      const { surveyId, emails } = req.body;

      if (!surveyId || !emails || !Array.isArray(emails)) {
        return res.status(400).json({ error: "Invalid request" });
      }

      const survey = await storage.getSurvey(surveyId);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }

      const host = req.get("host");
      const protocol = req.secure ? "https" : "http";

      const results = [];
      for (const email of emails) {
        const invitation = await storage.createInvitation({
          surveyId,
          email,
          status: "pending",
        });

        // Include unique token in the survey URL
        const surveyUrl = `${protocol}://${host}/survey/${surveyId}?token=${invitation.uniqueToken}`;
        const success = await sendSurveyInvitation(email, survey, surveyUrl);

        await storage.updateInvitation(invitation.id, {
          status: success ? "sent" : "failed",
          sentAt: success ? new Date() : undefined,
        });

        results.push({ email, success });
      }

      res.json({ results });
    } catch (error) {
      console.error("Send invitations error:", error);
      res.status(500).json({ error: "Failed to send invitations" });
    }
  });

  // Generate links only (without sending emails)
  app.post("/api/invitations/generate-links", isAuthenticated, async (req, res) => {
    try {
      const { surveyId, emails } = req.body;

      if (!surveyId || !emails || !Array.isArray(emails)) {
        return res.status(400).json({ error: "Invalid request" });
      }

      const survey = await storage.getSurvey(surveyId);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }

      const host = req.get("host");
      const protocol = req.secure ? "https" : "http";

      const results = [];
      for (const email of emails) {
        const invitation = await storage.createInvitation({
          surveyId,
          email,
          status: "link_only",
        });

        const surveyUrl = `${protocol}://${host}/survey/${surveyId}?token=${invitation.uniqueToken}`;
        results.push({ 
          email, 
          url: surveyUrl,
          token: invitation.uniqueToken,
          invitationId: invitation.id 
        });
      }

      res.json({ results });
    } catch (error) {
      console.error("Generate links error:", error);
      res.status(500).json({ error: "Failed to generate links" });
    }
  });

  // CSV Export (requires elevated permissions)
  app.get("/api/export/csv", isAuthenticated, isElevatedUser, async (req: any, res) => {
    try {
      const surveyId = req.query.surveyId as string;
      const includeAiScores = req.query.includeAiScores === "true";
      const includeTimestamps = req.query.includeTimestamps === "true";

      const surveys = await storage.getSurveys();
      let responses = await storage.getResponses(surveyId === "all" ? undefined : surveyId);

      // Get all questions for the surveys
      const allQuestions = [];
      for (const survey of surveys) {
        const questions = await storage.getQuestions(survey.id);
        allQuestions.push(...questions);
      }

      const csv = generateCSV(surveys, allQuestions, responses, {
        includeAiScores,
        includeTimestamps,
      });

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="survey-responses-${new Date().toISOString().split("T")[0]}.csv"`);
      res.send(csv);
    } catch (error) {
      console.error("Export CSV error:", error);
      res.status(500).json({ error: "Failed to export CSV" });
    }
  });

  // PDF Download for individual response
  app.get("/api/responses/:responseId/pdf", isAuthenticated, async (req, res) => {
    try {
      const { responseId } = req.params;
      
      const response = await storage.getResponse(responseId);
      if (!response) {
        return res.status(404).json({ error: "Response not found" });
      }
      
      const survey = await storage.getSurvey(response.surveyId);
      if (!survey) {
        return res.status(404).json({ error: "Survey not found" });
      }
      
      const questions = await storage.getQuestions(response.surveyId);
      const pdfBuffer = await generateSurveyReport(survey, questions, response);
      
      const filename = `${survey.title.replace(/[^a-zA-Z0-9]/g, '_')}_${response.respondentEmail.split('@')[0]}_${new Date().toISOString().split('T')[0]}.pdf`;
      
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("PDF download error:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Settings
  app.post("/api/settings", isAuthenticated, async (req, res) => {
    try {
      // In a real app, you'd save these to a settings table
      // For now, just acknowledge the save
      res.json({ success: true });
    } catch (error) {
      console.error("Save settings error:", error);
      res.status(500).json({ error: "Failed to save settings" });
    }
  });

  // Check OpenAI API key status
  app.get("/api/settings/openai-status", isAuthenticated, isElevatedUser, async (req, res) => {
    try {
      // Check if we have a valid decryptable API key
      const apiKey = await getDecryptedApiKey();
      res.json({ configured: !!apiKey });
    } catch (error) {
      // Never log details that might contain sensitive info
      console.error("OpenAI status check error");
      res.status(500).json({ error: "Failed to check OpenAI status" });
    }
  });

  // Save OpenAI API key (encrypted)
  app.post("/api/settings/openai-key", isAuthenticated, isElevatedUser, async (req, res) => {
    try {
      const { apiKey } = req.body;
      
      if (!apiKey || typeof apiKey !== "string" || !apiKey.startsWith("sk-")) {
        return res.status(400).json({ error: "Invalid API key format. Key should start with 'sk-'" });
      }

      // Encrypt the API key before storing
      const encryptedKey = encrypt(apiKey);
      await storage.setSetting("OPENAI_API_KEY", encryptedKey);
      res.json({ success: true });
    } catch (error) {
      // Never log the API key
      console.error("Save OpenAI key error: Failed to save");
      res.status(500).json({ error: "Failed to save API key" });
    }
  });

  // Get LLM configuration (with defaults)
  app.get("/api/settings/llm-config", isAuthenticated, isElevatedUser, async (req, res) => {
    try {
      const { defaultLLMConfig, llmConfigKeys } = await import("./config/llmDefaults");
      const savedSettings = await storage.getSettings([...llmConfigKeys]);
      
      const config = {
        model: savedSettings["llm_model"] || defaultLLMConfig.model,
        maxTokens: parseInt(savedSettings["llm_max_tokens"]) || defaultLLMConfig.maxTokens,
        temperature: parseFloat(savedSettings["llm_temperature"]) || defaultLLMConfig.temperature,
        topP: parseFloat(savedSettings["llm_top_p"]) || defaultLLMConfig.topP,
        frequencyPenalty: parseFloat(savedSettings["llm_frequency_penalty"]) || defaultLLMConfig.frequencyPenalty,
        presencePenalty: parseFloat(savedSettings["llm_presence_penalty"]) || defaultLLMConfig.presencePenalty,
      };
      
      res.json({ config, defaults: defaultLLMConfig });
    } catch (error) {
      console.error("Get LLM config error:", error);
      res.status(500).json({ error: "Failed to get LLM configuration" });
    }
  });

  // Save LLM configuration
  app.post("/api/settings/llm-config", isAuthenticated, isElevatedUser, async (req, res) => {
    try {
      const { model, maxTokens, temperature, topP, frequencyPenalty, presencePenalty } = req.body;
      
      if (model !== undefined) {
        await storage.setSetting("llm_model", String(model));
      }
      if (maxTokens !== undefined) {
        const tokens = parseInt(maxTokens);
        if (isNaN(tokens) || tokens < 100 || tokens > 128000) {
          return res.status(400).json({ error: "Max tokens must be between 100 and 128000" });
        }
        await storage.setSetting("llm_max_tokens", String(tokens));
      }
      if (temperature !== undefined) {
        const temp = parseFloat(temperature);
        if (isNaN(temp) || temp < 0 || temp > 2) {
          return res.status(400).json({ error: "Temperature must be between 0 and 2" });
        }
        await storage.setSetting("llm_temperature", String(temp));
      }
      if (topP !== undefined) {
        const tp = parseFloat(topP);
        if (isNaN(tp) || tp < 0 || tp > 1) {
          return res.status(400).json({ error: "Top P must be between 0 and 1" });
        }
        await storage.setSetting("llm_top_p", String(tp));
      }
      if (frequencyPenalty !== undefined) {
        const fp = parseFloat(frequencyPenalty);
        if (isNaN(fp) || fp < 0 || fp > 2) {
          return res.status(400).json({ error: "Frequency penalty must be between 0 and 2" });
        }
        await storage.setSetting("llm_frequency_penalty", String(fp));
      }
      if (presencePenalty !== undefined) {
        const pp = parseFloat(presencePenalty);
        if (isNaN(pp) || pp < 0 || pp > 2) {
          return res.status(400).json({ error: "Presence penalty must be between 0 and 2" });
        }
        await storage.setSetting("llm_presence_penalty", String(pp));
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Save LLM config error:", error);
      res.status(500).json({ error: "Failed to save LLM configuration" });
    }
  });

  // Reset LLM configuration to defaults
  app.post("/api/settings/llm-config/reset", isAuthenticated, isElevatedUser, async (req, res) => {
    try {
      const { llmConfigKeys } = await import("./config/llmDefaults");
      for (const key of llmConfigKeys) {
        await storage.setSetting(key, "");
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Reset LLM config error:", error);
      res.status(500).json({ error: "Failed to reset LLM configuration" });
    }
  });

  return httpServer;
}
