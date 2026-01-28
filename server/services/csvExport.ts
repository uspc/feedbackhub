import type { Survey, Question, SurveyResponse } from "@shared/schema";

export function generateCSV(
  surveys: Survey[],
  questions: Question[],
  responses: SurveyResponse[],
  options: {
    includeAiScores: boolean;
    includeTimestamps: boolean;
  }
): string {
  if (responses.length === 0) {
    return "No responses found";
  }

  // Build header row
  const headers: string[] = ["Response ID", "Survey Title", "Respondent Name", "Respondent Email"];

  if (options.includeTimestamps) {
    headers.push("Completed At");
  }

  if (options.includeAiScores) {
    headers.push("AI Score", "AI Analysis");
  }

  // Add question headers
  const questionMap = new Map<string, Question>();
  questions.forEach((q) => questionMap.set(q.id, q));

  const allQuestionIds = [...new Set(questions.map((q) => q.id))];
  allQuestionIds.forEach((qId) => {
    const question = questionMap.get(qId);
    if (question) {
      headers.push(question.questionText);
    }
  });

  // Build data rows
  const rows: string[][] = [headers];

  responses.forEach((response) => {
    const survey = surveys.find((s) => s.id === response.surveyId);
    const row: string[] = [
      response.id,
      survey?.title || "Unknown Survey",
      response.respondentName || "",
      response.respondentEmail,
    ];

    if (options.includeTimestamps) {
      row.push(response.completedAt ? new Date(response.completedAt).toISOString() : "");
    }

    if (options.includeAiScores) {
      row.push(
        response.aiScore !== null && response.aiScore !== undefined ? String(response.aiScore) : "",
        response.aiAnalysis || ""
      );
    }

    // Add answers for each question
    allQuestionIds.forEach((qId) => {
      const answer = response.answers[qId];
      if (answer === undefined || answer === null) {
        row.push("");
      } else if (Array.isArray(answer)) {
        row.push(answer.join("; "));
      } else {
        row.push(String(answer));
      }
    });

    rows.push(row);
  });

  // Convert to CSV format with proper escaping
  return rows
    .map((row) =>
      row
        .map((cell) => {
          // Escape quotes and wrap in quotes if contains comma, quote, or newline
          const escaped = String(cell).replace(/"/g, '""');
          if (escaped.includes(",") || escaped.includes('"') || escaped.includes("\n")) {
            return `"${escaped}"`;
          }
          return escaped;
        })
        .join(",")
    )
    .join("\n");
}
