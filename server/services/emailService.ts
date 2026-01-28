import nodemailer from "nodemailer";
import type { Survey, SurveyResponse } from "@shared/schema";

// Create transporter - uses ethereal for dev or configured SMTP for prod
let transporter: nodemailer.Transporter | null = null;

async function getTransporter(): Promise<nodemailer.Transporter> {
  if (transporter) return transporter;

  // For production, you'd configure SMTP settings
  // For now, we'll use a mock that logs emails
  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Create test account for development
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log("Using Ethereal test email account");
  }

  return transporter;
}

export async function sendSurveyInvitation(
  email: string,
  survey: Survey,
  surveyUrl: string
): Promise<boolean> {
  try {
    const transport = await getTransporter();

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #5D87FF 0%, #9b59b6 100%); padding: 30px; text-align: center; }
            .header h1 { color: white; margin: 0; font-size: 24px; }
            .content { padding: 30px; }
            .content h2 { color: #2A3547; margin-top: 0; }
            .content p { color: #5A6A85; line-height: 1.6; }
            .button { display: inline-block; background: linear-gradient(135deg, #5D87FF 0%, #9b59b6 100%); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 20px 0; }
            .footer { padding: 20px 30px; background: #f8fafc; text-align: center; color: #94a3b8; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>You're Invited!</h1>
            </div>
            <div class="content">
              <h2>${survey.title}</h2>
              <p>${survey.description || "We value your feedback and would love to hear from you."}</p>
              <p>This survey will take approximately ${survey.estimatedTime || 5} minutes to complete.</p>
              <p style="text-align: center;">
                <a href="${surveyUrl}" class="button">Take Survey</a>
              </p>
              <p style="font-size: 12px; color: #94a3b8;">If the button doesn't work, copy and paste this link: ${surveyUrl}</p>
            </div>
            <div class="footer">
              <p>Thank you for your time and feedback!</p>
              <p>Sent via SurveyPro</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const info = await transport.sendMail({
      from: process.env.SMTP_FROM || '"SurveyPro" <noreply@surveypro.com>',
      to: email,
      subject: `Survey Invitation: ${survey.title}`,
      html,
    });

    console.log("Survey invitation sent:", info.messageId);
    if (info.messageId && nodemailer.getTestMessageUrl(info)) {
      console.log("Preview URL:", nodemailer.getTestMessageUrl(info));
    }

    return true;
  } catch (error) {
    console.error("Failed to send survey invitation:", error);
    return false;
  }
}

export async function sendReportEmail(
  email: string,
  survey: Survey,
  response: SurveyResponse,
  pdfBuffer: Buffer
): Promise<boolean> {
  try {
    const transport = await getTransporter();

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #5D87FF 0%, #9b59b6 100%); padding: 30px; text-align: center; }
            .header h1 { color: white; margin: 0; font-size: 24px; }
            .content { padding: 30px; }
            .content h2 { color: #2A3547; margin-top: 0; }
            .content p { color: #5A6A85; line-height: 1.6; }
            ${response.aiScore !== null ? `
            .score-box { background: #F5F7FF; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }
            .score-box .score { font-size: 48px; font-weight: bold; color: #5D87FF; }
            .score-box .label { color: #5A6A85; font-size: 14px; }
            ` : ""}
            .footer { padding: 20px 30px; background: #f8fafc; text-align: center; color: #94a3b8; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Your Survey Report</h1>
            </div>
            <div class="content">
              <h2>${survey.title}</h2>
              <p>Thank you for completing our survey! Your feedback is valuable to us.</p>
              ${response.aiScore !== null ? `
              <div class="score-box">
                <div class="label">Your Response Score</div>
                <div class="score">${response.aiScore}/100</div>
                ${response.aiAnalysis ? `<p style="margin-top: 10px; font-size: 13px;">${response.aiAnalysis}</p>` : ""}
              </div>
              ` : ""}
              <p>Please find your detailed response report attached to this email as a PDF.</p>
            </div>
            <div class="footer">
              <p>This report was automatically generated based on your survey responses.</p>
              <p>Sent via SurveyPro</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const info = await transport.sendMail({
      from: process.env.SMTP_FROM || '"SurveyPro" <noreply@surveypro.com>',
      to: email,
      subject: `Your Survey Report: ${survey.title}`,
      html,
      attachments: [
        {
          filename: `survey-report-${new Date().toISOString().split("T")[0]}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    console.log("Report email sent:", info.messageId);
    if (info.messageId && nodemailer.getTestMessageUrl(info)) {
      console.log("Preview URL:", nodemailer.getTestMessageUrl(info));
    }

    return true;
  } catch (error) {
    console.error("Failed to send report email:", error);
    return false;
  }
}
