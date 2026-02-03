# SurveyPro - Modern Feedback Platform

## Overview

SurveyPro is a full-stack survey management application that enables users to create, distribute, and analyze surveys with AI-powered scoring capabilities. The platform supports multi-tenant survey management with custom branding, automated PDF report generation, email distribution, and CSV data exports.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight alternative to React Router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming (light/dark mode support)
- **Forms**: React Hook Form with Zod validation
- **Build Tool**: Vite with hot module replacement

The frontend follows a page-based structure with protected admin routes and public survey-taking routes. Authentication state is managed through a custom `useAuth` hook that interfaces with the Replit Auth system.

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript (ESM modules)
- **API Design**: RESTful endpoints under `/api/*` prefix
- **Session Management**: Express sessions with PostgreSQL store (connect-pg-simple)
- **Authentication**: Replit OpenID Connect integration via Passport.js

The server implements role-based access control with "admin" and "elevated" user tiers for accessing administrative features. A middleware pattern checks user permissions before granting access to protected endpoints.

### Data Storage
- **Database**: PostgreSQL via Drizzle ORM
- **Schema Location**: `shared/schema.ts` defines all database tables
- **Migrations**: Drizzle Kit with `db:push` command for schema synchronization
- **Key Tables**: surveys, questions, surveyResponses, emailInvitations, userRoles, users, sessions
- **Section Features**: 
  - `isEnabled` field to toggle sections on/off (hidden during survey filling when disabled)
  - `parentSectionId` field for nested subsections (subsections grouped under parent sections)
- **Matrix Question Features**:
  - Per-row input type selection: radio (single select), checkbox (multi-select), number, or text/textarea
  - Each row can have a different input type for flexible grid-based data collection
  - Text input type uses multiline textarea for easier long text entry
  - Layout options: "standard" (rows on left, columns on top) or "transposed" (columns on left, rows on top)
  - Answer storage: radio/checkbox store per row.id, number/text store per cellKey (row.id_colIndex)

### File Storage
- **Provider**: Google Cloud Storage via Replit's object storage integration
- **Upload Flow**: Presigned URL pattern - client requests URL, then uploads directly to storage
- **Usage**: Survey logo uploads and exported files

### Core Services
- **AI Scoring**: OpenAI GPT integration for analyzing survey responses and generating scores
- **LLM Configuration**: Configurable LLM parameters stored in database with defaults from `server/config/llmDefaults.ts`
  - Model selection (gpt-5, gpt-4o, gpt-4o-mini, etc.)
  - Max tokens (100 - 128,000)
  - Temperature (0 - 2)
  - Top P (0 - 1)
  - Frequency penalty (0 - 2)
  - Presence penalty (0 - 2)
- **API Key Encryption**: OpenAI API keys encrypted with AES-256-GCM before database storage (uses SESSION_SECRET)
- **PDF Generation**: PDFKit for creating survey response reports
- **Email Service**: Nodemailer with configurable SMTP (Ethereal for development)
- **CSV Export**: Custom service for bulk data exports

## External Dependencies

### Authentication
- Replit Auth (OpenID Connect) - Primary authentication provider
- Passport.js with openid-client strategy

### Database
- PostgreSQL - Primary data store
- Drizzle ORM - Type-safe database queries
- connect-pg-simple - Session storage

### AI Services
- OpenAI API (GPT-5) - Survey response analysis and scoring

### Cloud Storage
- Google Cloud Storage - File uploads via Replit's sidecar service

### Email
- Nodemailer - Email delivery
- SMTP configuration or Ethereal (development)

### Frontend Libraries
- @tanstack/react-query - Server state management
- @radix-ui/* - Accessible UI primitives
- @uppy/* - File upload handling
- @dnd-kit/* - Drag-and-drop functionality for reordering sections and questions
- wouter - Client-side routing
- zod - Schema validation