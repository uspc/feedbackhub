import OpenAI from "openai";
import type { Question, SurveyResponse } from "@shared/schema";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key not configured");
  }
  if (!openai) {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openai;
}

export interface AIScoreResult {
  score: number;
  analysis: string;
}

export async function scoreSurveyResponse(
  questions: Question[],
  response: SurveyResponse
): Promise<AIScoreResult> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key not configured");
  }

  const questionAnswerPairs = questions.map((q) => ({
    question: q.questionText,
    type: q.questionType,
    answer: response.answers[q.id],
  }));

  const prompt = `Analyze the following survey responses and provide a score from 0-100 based on the quality, completeness, and sentiment of the responses. Also provide a brief analysis.

Survey Responses:
${JSON.stringify(questionAnswerPairs, null, 2)}

Provide your response in JSON format with exactly these fields:
{
  "score": <number between 0-100>,
  "analysis": "<brief analysis of the responses, 2-3 sentences>"
}`;

  try {
    const client = getOpenAIClient();
    const completion = await client.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: "You are an expert survey analyst. Analyze survey responses and provide scoring based on sentiment, completeness, and quality of feedback. Always respond with valid JSON.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 500,
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");

    return {
      score: Math.max(0, Math.min(100, Math.round(result.score || 50))),
      analysis: result.analysis || "No analysis available.",
    };
  } catch (error) {
    console.error("AI scoring error:", error);
    throw new Error("Failed to generate AI score");
  }
}
