import PDFDocument from "pdfkit";
import type { Survey, Question, SurveyResponse } from "@shared/schema";

// Helper to parse markdown-like formatting for PDFs
function addFormattedText(doc: PDFKit.PDFDocument, text: string, options: { x?: number; width?: number } = {}) {
  const lines = text.split('\n');
  const width = options.width || 500;
  
  for (const line of lines) {
    // Handle headers
    if (line.startsWith('### ')) {
      doc.moveDown(0.5);
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#2A3547').text(line.slice(4), { width });
      doc.moveDown(0.3);
    } else if (line.startsWith('## ')) {
      doc.moveDown(0.5);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#2A3547').text(line.slice(3), { width });
      doc.moveDown(0.3);
    } else if (line.startsWith('# ')) {
      doc.moveDown(0.5);
      doc.fontSize(18).font('Helvetica-Bold').fillColor('#5D87FF').text(line.slice(2), { width });
      doc.moveDown(0.3);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      // Bullet points
      doc.fontSize(11).font('Helvetica').fillColor('#5A6A85').text(`•  ${line.slice(2)}`, { width, indent: 15 });
    } else if (/^\d+\.\s/.test(line)) {
      // Numbered lists
      doc.fontSize(11).font('Helvetica').fillColor('#5A6A85').text(line, { width, indent: 10 });
    } else if (line.startsWith('**') && line.endsWith('**')) {
      // Bold text
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#2A3547').text(line.slice(2, -2), { width });
    } else if (line.trim() === '') {
      doc.moveDown(0.5);
    } else {
      // Regular text
      doc.fontSize(11).font('Helvetica').fillColor('#5A6A85').text(line, { width });
    }
  }
}

export async function generateLLMAnalysisReport(
  survey: Survey,
  analysisResult: string,
  prompt: string,
  responseCount: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Header with branding
      doc
        .fontSize(24)
        .font("Helvetica-Bold")
        .fillColor("#5D87FF")
        .text("LLM Analysis Report", { align: "center" });

      doc.moveDown(0.5);

      // Survey info
      doc
        .fontSize(16)
        .font("Helvetica-Bold")
        .fillColor("#2A3547")
        .text(survey.title, { align: "center" });

      doc.moveDown();

      // Report metadata box
      const metaY = doc.y;
      doc
        .rect(50, metaY, 495, 60)
        .fill("#F5F7FF");

      doc
        .fontSize(10)
        .font("Helvetica")
        .fillColor("#5A6A85")
        .text(`Generated: ${new Date().toLocaleString()}`, 65, metaY + 12)
        .text(`Responses Analyzed: ${responseCount}`, 65, metaY + 26)
        .text(`Analysis Prompt: ${prompt.slice(0, 80)}${prompt.length > 80 ? '...' : ''}`, 65, metaY + 40);

      doc.y = metaY + 75;

      // Separator
      doc
        .moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .strokeColor("#E0E5EC")
        .stroke();

      doc.moveDown();

      // Analysis Title
      doc
        .fontSize(16)
        .font("Helvetica-Bold")
        .fillColor("#2A3547")
        .text("Analysis Results");

      doc.moveDown(0.5);

      // Analysis content with formatting
      addFormattedText(doc, analysisResult, { width: 495 });

      // Footer on each page
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc
          .fontSize(9)
          .font("Helvetica")
          .fillColor("#A0AEC0")
          .text(
            `SurveyPro LLM Analysis Report - Page ${i + 1}`,
            50,
            doc.page.height - 40,
            { align: "center", width: 495 }
          );
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export async function generateSurveyReport(
  survey: Survey,
  questions: Question[],
  response: SurveyResponse
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Header
      doc
        .fontSize(24)
        .font("Helvetica-Bold")
        .fillColor("#5D87FF")
        .text("Survey Response Report", { align: "center" });

      doc.moveDown();

      // Survey Title
      doc
        .fontSize(18)
        .font("Helvetica-Bold")
        .fillColor("#2A3547")
        .text(survey.title);

      doc.moveDown(0.5);

      // Respondent Info
      doc
        .fontSize(12)
        .font("Helvetica")
        .fillColor("#5A6A85")
        .text(`Respondent: ${response.respondentName || "Anonymous"}`)
        .text(`Email: ${response.respondentEmail}`)
        .text(`Submitted: ${response.completedAt ? new Date(response.completedAt).toLocaleString() : "N/A"}`);

      doc.moveDown();

      // AI Score Section (if available)
      if (response.aiScore !== null && response.aiScore !== undefined) {
        doc
          .rect(50, doc.y, 500, 80)
          .fill("#F5F7FF");

        doc
          .fontSize(14)
          .font("Helvetica-Bold")
          .fillColor("#5D87FF")
          .text("AI Analysis Score", 70, doc.y - 65);

        doc
          .fontSize(36)
          .font("Helvetica-Bold")
          .fillColor("#5D87FF")
          .text(`${response.aiScore}/100`, 70, doc.y - 45);

        if (response.aiAnalysis) {
          doc
            .fontSize(10)
            .font("Helvetica")
            .fillColor("#5A6A85")
            .text(response.aiAnalysis, 200, doc.y - 60, { width: 330 });
        }

        doc.moveDown(4);
      }

      // Separator
      doc
        .moveTo(50, doc.y)
        .lineTo(550, doc.y)
        .strokeColor("#E0E5EC")
        .stroke();

      doc.moveDown();

      // Questions and Answers
      doc
        .fontSize(16)
        .font("Helvetica-Bold")
        .fillColor("#2A3547")
        .text("Responses");

      doc.moveDown(0.5);

      questions.forEach((question, index) => {
        const answer = response.answers[question.id];

        doc
          .fontSize(12)
          .font("Helvetica-Bold")
          .fillColor("#2A3547")
          .text(`${index + 1}. ${question.questionText}`);

        doc.moveDown(0.3);

        let answerText = "";
        if (Array.isArray(answer)) {
          answerText = answer.join(", ");
        } else if (typeof answer === "number") {
          answerText = question.questionType === "rating"
            ? `${answer} out of 5 stars`
            : String(answer);
        } else {
          answerText = String(answer || "No response");
        }

        doc
          .fontSize(11)
          .font("Helvetica")
          .fillColor("#5A6A85")
          .text(answerText, { indent: 20 });

        doc.moveDown();
      });

      // Footer
      doc.moveDown(2);
      doc
        .fontSize(9)
        .font("Helvetica")
        .fillColor("#A0AEC0")
        .text(
          `Generated by SurveyPro on ${new Date().toLocaleString()}`,
          { align: "center" }
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
