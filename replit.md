# VoiceCRM - Voice-Driven Service CRM & Offer Automation

## Overview

VoiceCRM is a multi-tenant, domain-agnostic CRM platform designed to automate quote requests and offer generation using AI-powered voice and text assistants. The platform is built to be replicable for any service industry (construction, legal, medical, HVAC, etc.) by configuring domain-specific knowledge bases, pricing rules, and AI prompts rather than changing code.

**Primary Goal**: Transform client requests into validated draft offers in under 15 minutes with mandatory human approval.

**Key Features**:
- Multi-tenant architecture with multiple domains per tenant
- AI-powered data extraction from voice/text conversations
- Configurable pricing engine with markup/margin calculations
- Template-based offer document generation
- Event-driven automation layer for workflows
- Embeddable website widget for voice/text input

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight alternative to React Router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode)
- **Build Tool**: Vite with custom development plugins for Replit

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Pattern**: RESTful endpoints under `/api/*` prefix
- **Authentication**: Session-based auth with bcrypt password hashing
- **Real-time**: WebSocket support for live updates
- **AI Integration**: Google Gemini via Replit AI Integrations (OpenAI-compatible interface)

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts` (shared between client/server)
- **Migrations**: Drizzle Kit with `db:push` command
- **Object Storage**: Google Cloud Storage via Replit Object Storage integration

### Core Domain Entities
- **Tenants**: Top-level organization containers
- **Domains**: Business units within tenants (e.g., tende.ro, avocat-bucuresti.ro)
- **Knowledge Documents**: Domain-specific pricing, rules, FAQs
- **Quote Requests**: Incoming client inquiries from email/widget
- **Offers**: Generated price quotes with approval workflow
- **Templates**: HTML templates for offer document rendering
- **Pricing Versions/Items**: Configurable pricing catalogs per domain

### Key Design Patterns
- **Multi-tenancy**: All entities scoped to tenant/domain IDs
- **Domain Configuration**: AI behavior, extraction schemas, and pricing logic defined per domain in database (not code)
- **Event-Driven Outbox**: `outbox_events` table for async workflow triggers
- **Separation of Concerns**: Dedicated service modules for AI, pricing, and templates

## External Dependencies

### AI Services
- **Gemini API**: Accessed via Replit AI Integrations (`AI_INTEGRATIONS_GEMINI_API_KEY`, `AI_INTEGRATIONS_GEMINI_BASE_URL`)
- **Models Used**: gemini-2.5-flash (fast), gemini-2.5-pro (advanced), gemini-2.5-flash-image (image generation)
- **Gemini Live API**: For real-time bidirectional voice conversations (`GOOGLE_API_KEY`)
  - WebSocket endpoint: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent`
  - Audio format: PCM 16-bit, 16kHz input, 24kHz output

### Database
- **PostgreSQL**: Connection via `DATABASE_URL` environment variable

### Object Storage
- **Google Cloud Storage**: Via Replit sidecar endpoint for presigned URL uploads
- **File Uploads**: Uppy library with AWS S3-compatible presigned URL flow

### Email (Planned)
- **Nodemailer**: Configured for sending offer documents
- **Gmail API**: Planned for inbox integration

### Authentication
- **express-session**: Session management
- **bcrypt**: Password hashing

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `AI_INTEGRATIONS_GEMINI_API_KEY`: Gemini API key from Replit
- `AI_INTEGRATIONS_GEMINI_BASE_URL`: Gemini base URL from Replit
- `SESSION_SECRET`: Session encryption key (optional, has default)

## Production Deployment

- **Production URL**: `https://code-creator-pro.replit.app`
- **Deployment Type**: Reserved VM (not Autoscale - Autoscale had issues with routing)
- **Widget Embed Script**:
```html
<script>
  window.VoiceCRMConfig = {
    domainId: "YOUR_DOMAIN_ID",
    position: "bottom-right",
    primaryColor: "#6366f1"
  };
</script>
<script src="https://code-creator-pro.replit.app/widget.js"></script>
```

### API Endpoints
- `GET /health` - Health check endpoint
- `GET /widget.js` - Embeddable widget JavaScript
- `POST /api/widget/chat` - Widget chat API (CORS enabled, creates quote requests automatically)
- `GET /api/widget/history/:sessionId` - Widget conversation history
- `GET /api/widget/voice-config` - Returns Gemini Live API configuration for direct browser connection
- `WS /ws/voice` - WebSocket endpoint for Gemini Live voice chat (params: domainId, sessionId)
- `GET /api/quotes` - List quote requests (alias for /api/quote-requests)

### Test Credentials
- **Super Admin**: superadmin@platform.ro / superadmin123
- **Demo Admin 1**: admin@tende.ro / demo123
- **Demo Admin 2**: admin@avocat-bucuresti.ro / demo123

### Recent Fixes (Feb 2026)
- Fixed duplicate endpoint issue where widget chat was not saving quote requests
- Added /api/quotes alias for frontend compatibility
- Quote requests from widget conversations now automatically appear in admin dashboard