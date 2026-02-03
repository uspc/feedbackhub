# SurveyPro Local Deployment Guide

This guide provides step-by-step instructions for deploying SurveyPro on a local machine.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Software Installation](#software-installation)
3. [Project Setup](#project-setup)
4. [Database Configuration](#database-configuration)
5. [Environment Variables](#environment-variables)
6. [Running the Application](#running-the-application)
7. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software

| Software | Minimum Version | Purpose |
|----------|-----------------|---------|
| Node.js | 20.x LTS | JavaScript runtime |
| npm | 10.x | Package manager (included with Node.js) |
| PostgreSQL | 14.x or higher | Database server |
| Git | 2.x | Version control |

### Optional Software

| Software | Purpose |
|----------|---------|
| pgAdmin 4 | PostgreSQL GUI management tool |
| VS Code | Recommended code editor |
| Postman | API testing |

### System Requirements

- **Operating System**: Windows 10/11, macOS 10.15+, or Linux (Ubuntu 20.04+)
- **RAM**: Minimum 4GB, recommended 8GB+
- **Disk Space**: 2GB free space
- **Network**: Internet connection for package installation

---

## Software Installation

### 1. Install Node.js

#### Windows

1. Download the LTS installer from [nodejs.org](https://nodejs.org/)
2. Run the installer (e.g., `node-v20.x.x-x64.msi`)
3. Follow installation wizard (use default options)
4. Verify installation:
   ```powershell
   node --version
   npm --version
   ```

#### macOS

**Option A: Using Homebrew (Recommended)**
```bash
# Install Homebrew if not installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node@20

# Verify installation
node --version
npm --version
```

**Option B: Using Installer**
1. Download the macOS installer from [nodejs.org](https://nodejs.org/)
2. Run the `.pkg` file and follow instructions
3. Verify installation in Terminal

#### Linux (Ubuntu/Debian)

```bash
# Update package index
sudo apt update

# Install Node.js 20.x using NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version
npm --version
```

#### Linux (Fedora/RHEL)

```bash
# Install Node.js 20.x
sudo dnf install -y nodejs

# Or using NodeSource
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs

# Verify
node --version
npm --version
```

---

### 2. Install PostgreSQL

#### Windows

1. Download installer from [PostgreSQL Downloads](https://www.postgresql.org/download/windows/)
2. Run the installer
3. During installation:
   - Set a password for the `postgres` superuser (remember this!)
   - Keep default port `5432`
   - Select your locale
   - Optionally install pgAdmin 4 (recommended)
4. Add PostgreSQL to PATH:
   - Right-click "This PC" > Properties > Advanced System Settings
   - Click "Environment Variables"
   - Edit "Path" and add: `C:\Program Files\PostgreSQL\16\bin`
5. Verify:
   ```powershell
   psql --version
   ```

#### macOS

**Using Homebrew (Recommended)**
```bash
# Install PostgreSQL
brew install postgresql@16

# Start PostgreSQL service
brew services start postgresql@16

# Add to PATH (add to ~/.zshrc or ~/.bash_profile)
echo 'export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc

# Verify
psql --version

# Create default database
createdb $(whoami)
```

**Using Postgres.app**
1. Download from [postgresapp.com](https://postgresapp.com/)
2. Move to Applications folder
3. Open and click "Initialize"
4. Add CLI tools to PATH as instructed

#### Linux (Ubuntu/Debian)

```bash
# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Start service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify
psql --version

# Set password for postgres user
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'your_password';"
```

#### Linux (Fedora/RHEL)

```bash
# Install PostgreSQL
sudo dnf install -y postgresql-server postgresql-contrib

# Initialize database
sudo postgresql-setup --initdb

# Start and enable service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Set password
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'your_password';"
```

---

### 3. Install Git

#### Windows

1. Download from [git-scm.com](https://git-scm.com/download/windows)
2. Run installer with default options
3. Verify:
   ```powershell
   git --version
   ```

#### macOS

```bash
# Git is included with Xcode Command Line Tools
xcode-select --install

# Or using Homebrew
brew install git

# Verify
git --version
```

#### Linux

```bash
# Ubuntu/Debian
sudo apt install -y git

# Fedora/RHEL
sudo dnf install -y git

# Verify
git --version
```

---

## Project Setup

### 1. Clone the Repository

```bash
# Clone the project
git clone <repository-url> surveypro
cd surveypro
```

### 2. Install Dependencies

```bash
# Install all npm packages
npm install
```

This installs all required packages including:
- Express.js (web server)
- React (frontend framework)
- Drizzle ORM (database toolkit)
- Vite (build tool)
- And all other dependencies listed in `package.json`

---

## Database Configuration

### 1. Create the Database

#### Using psql Command Line

```bash
# Connect as postgres superuser
# Windows (in Command Prompt as Admin):
psql -U postgres

# macOS/Linux:
sudo -u postgres psql
```

```sql
-- Create the database
CREATE DATABASE surveypro;

-- Create a dedicated user (optional but recommended)
CREATE USER surveypro_user WITH ENCRYPTED PASSWORD 'your_secure_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE surveypro TO surveypro_user;

-- Connect to the database and grant schema privileges
\c surveypro
GRANT ALL ON SCHEMA public TO surveypro_user;

-- Exit psql
\q
```

#### Using pgAdmin 4

1. Open pgAdmin 4
2. Right-click "Databases" > Create > Database
3. Enter name: `surveypro`
4. Click Save

### 2. Run Database Migrations

```bash
# Push schema to database
npm run db:push
```

This creates all necessary tables using Drizzle ORM.

---

## Environment Variables

### 1. Create Environment File

Create a `.env` file in the project root:

```bash
# Create .env file
touch .env
```

### 2. Configure Variables

Add the following to your `.env` file:

```env
# Database Configuration
DATABASE_URL=postgresql://surveypro_user:your_secure_password@localhost:5432/surveypro

# Session Security (generate a random 32+ character string)
SESSION_SECRET=your-super-secret-session-key-minimum-32-characters

# Server Configuration
NODE_ENV=development
PORT=5000

# OpenAI API Key (optional - required for AI features)
OPENAI_API_KEY=sk-your-openai-api-key

# SMTP Configuration (optional - for email features)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASSWORD=your-smtp-password
SMTP_FROM=noreply@example.com
```

### 3. Generate a Secure Session Secret

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Using openssl (macOS/Linux)
openssl rand -hex 32
```

### Environment Variable Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Secret key for session encryption (min 32 chars) |
| `NODE_ENV` | No | `development` or `production` |
| `PORT` | No | Server port (default: 5000) |
| `OPENAI_API_KEY` | No | OpenAI API key for AI features |
| `SMTP_HOST` | No | SMTP server hostname |
| `SMTP_PORT` | No | SMTP server port |
| `SMTP_USER` | No | SMTP username/email |
| `SMTP_PASSWORD` | No | SMTP password |
| `SMTP_FROM` | No | Default from email address |

---

## Running the Application

### Development Mode

```bash
# Start development server with hot reload
npm run dev
```

The application will be available at: `http://localhost:5000`

### Production Build

```bash
# Build for production
npm run build

# Start production server
npm start
```

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run db:push` | Push schema changes to database |
| `npm run db:studio` | Open Drizzle Studio (database GUI) |

---

## Authentication Setup (Local Development)

Since SurveyPro uses Replit Auth in production, for local development you have two options:

### Option A: Mock Authentication (Recommended for Testing)

Create a simple auth bypass for local development by modifying `server/replitAuth.ts`:

```typescript
// Add at the top of the file for local dev
if (process.env.NODE_ENV === 'development' && !process.env.REPLIT_DEPLOYMENT) {
  // Use mock user for local development
  app.use((req, res, next) => {
    req.user = {
      claims: {
        sub: 'local-dev-user',
        email: 'dev@localhost',
        first_name: 'Local',
        last_name: 'Developer'
      }
    };
    req.isAuthenticated = () => true;
    next();
  });
}
```

### Option B: Use a Different Auth Provider

Replace Replit Auth with a local authentication system:
- Passport.js with local strategy
- JWT-based authentication
- OAuth with Google/GitHub

---

## Troubleshooting

### Database Connection Issues

**Error**: `ECONNREFUSED` or "Connection refused"

```bash
# Check if PostgreSQL is running
# Windows
net start postgresql

# macOS
brew services list
brew services start postgresql@16

# Linux
sudo systemctl status postgresql
sudo systemctl start postgresql
```

**Error**: "Password authentication failed"

1. Verify password in `.env` matches database user password
2. Check `pg_hba.conf` allows local connections:
   ```
   # Windows: C:\Program Files\PostgreSQL\16\data\pg_hba.conf
   # Linux: /etc/postgresql/16/main/pg_hba.conf
   # macOS: /opt/homebrew/var/postgresql@16/pg_hba.conf
   ```
   Ensure line exists:
   ```
   host    all    all    127.0.0.1/32    md5
   ```

### Port Already in Use

**Error**: `EADDRINUSE: address already in use :::5000`

```bash
# Find process using port 5000
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# macOS/Linux
lsof -i :5000
kill -9 <PID>
```

Or change the port in `.env`:
```env
PORT=3000
```

### Module Not Found

**Error**: `Cannot find module 'xyz'`

```bash
# Reinstall dependencies
rm -rf node_modules
rm package-lock.json
npm install
```

### Database Schema Issues

**Error**: "relation does not exist"

```bash
# Re-push schema
npm run db:push --force
```

### TypeScript Errors

```bash
# Check for type errors
npx tsc --noEmit

# Clear TypeScript cache
rm -rf node_modules/.cache
```

---

## Directory Structure

```
surveypro/
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── hooks/         # Custom React hooks
│   │   └── lib/           # Utility functions
│   └── index.html
├── server/                 # Backend Express application
│   ├── config/            # Configuration files
│   ├── services/          # Business logic services
│   ├── routes.ts          # API routes
│   ├── storage.ts         # Database operations
│   └── index.ts           # Server entry point
├── shared/                 # Shared code (types, schemas)
│   └── schema.ts          # Drizzle database schema
├── docs/                   # Documentation
├── .env                    # Environment variables (create this)
├── package.json            # Project dependencies
├── drizzle.config.ts       # Database configuration
├── vite.config.ts          # Vite build configuration
└── tsconfig.json           # TypeScript configuration
```

---

## Additional Resources

### Documentation Links

- [Node.js Documentation](https://nodejs.org/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Express.js Guide](https://expressjs.com/en/guide/routing.html)
- [React Documentation](https://react.dev/)
- [Drizzle ORM Documentation](https://orm.drizzle.team/docs/overview)
- [Vite Guide](https://vitejs.dev/guide/)

### Getting Help

If you encounter issues not covered here:
1. Check the error message carefully
2. Search for the error in project issues
3. Review relevant documentation
4. Check Stack Overflow for similar issues

---

## Version Information

- Document Version: 1.0
- Last Updated: February 2026
- Compatible with SurveyPro v1.x
