# LLM Configuration Documentation

## Overview

SurveyPro includes a configurable LLM (Large Language Model) system that powers AI-driven survey response analysis. Administrators can fine-tune the AI behavior through the Settings page to optimize analysis quality, cost, and response characteristics.

## Architecture

### Configuration Flow

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Settings UI    │────▶│  API Endpoints   │────▶│   Database      │
│  (React)        │     │  (Express)       │     │  (app_settings) │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                                │
                                ▼
                        ┌──────────────────┐
                        │  Default Config  │
                        │  (llmDefaults.ts)│
                        └──────────────────┘
```

### File Locations

| File | Purpose |
|------|---------|
| `server/config/llmDefaults.ts` | Default LLM configuration values |
| `client/src/pages/admin/Settings.tsx` | Settings UI with LLM configuration card |
| `server/routes.ts` | API endpoints for LLM config management |
| `server/storage.ts` | Database operations for settings storage |
| `shared/schema.ts` | Database schema including `app_settings` table |

## Configuration Parameters

### Model Selection

| Model | Description | Best For |
|-------|-------------|----------|
| `gpt-5` | Latest and most capable model (default) | Complex analysis, nuanced insights |
| `gpt-4o` | Optimized GPT-4 variant | Balance of speed and quality |
| `gpt-4o-mini` | Smaller, faster GPT-4o | Cost-effective analysis |
| `gpt-4-turbo` | High-performance GPT-4 | Fast, high-quality responses |
| `gpt-4` | Standard GPT-4 | Reliable, consistent analysis |
| `gpt-3.5-turbo` | Fastest, most economical | Simple surveys, high volume |

### Token Limits

- **Range**: 100 - 128,000 tokens
- **Default**: 4,096 tokens
- **Impact**: Controls maximum response length

**Guidance**:
- Short summaries: 500-1,000 tokens
- Detailed analysis: 2,000-4,000 tokens
- Comprehensive reports: 8,000-16,000 tokens
- Full survey analysis: 16,000+ tokens

### Temperature

- **Range**: 0.0 - 2.0
- **Default**: 0.7
- **Impact**: Controls randomness/creativity

**Guidance**:
| Value | Behavior | Use Case |
|-------|----------|----------|
| 0.0 - 0.3 | Deterministic, focused | Factual analysis, scoring |
| 0.4 - 0.7 | Balanced | General analysis (default) |
| 0.8 - 1.2 | Creative, varied | Insight generation |
| 1.3 - 2.0 | Highly random | Brainstorming, exploration |

### Top P (Nucleus Sampling)

- **Range**: 0.0 - 1.0
- **Default**: 1.0
- **Impact**: Limits token selection to top probability mass

**Guidance**:
- `1.0`: Consider all tokens (default)
- `0.9`: More focused, still diverse
- `0.5`: Very focused responses

**Note**: Typically, adjust either Temperature OR Top P, not both.

### Frequency Penalty

- **Range**: 0.0 - 2.0
- **Default**: 0.0
- **Impact**: Reduces repetition of frequent tokens

**Guidance**:
| Value | Effect |
|-------|--------|
| 0.0 | No penalty (default) |
| 0.5 | Mild reduction in repetition |
| 1.0 | Strong reduction in repetition |
| 2.0 | Maximum variety (may affect coherence) |

### Presence Penalty

- **Range**: 0.0 - 2.0
- **Default**: 0.0
- **Impact**: Encourages discussing new topics

**Guidance**:
| Value | Effect |
|-------|--------|
| 0.0 | No penalty (default) |
| 0.5 | Mild encouragement for new topics |
| 1.0 | Strong encouragement for variety |
| 2.0 | Maximum topic diversity |

## API Reference

### Get LLM Configuration

```http
GET /api/settings/llm-config
```

**Response**:
```json
{
  "config": {
    "model": "gpt-5",
    "maxTokens": 4096,
    "temperature": 0.7,
    "topP": 1.0,
    "frequencyPenalty": 0,
    "presencePenalty": 0
  },
  "defaults": {
    "model": "gpt-5",
    "maxTokens": 4096,
    "temperature": 0.7,
    "topP": 1.0,
    "frequencyPenalty": 0,
    "presencePenalty": 0
  }
}
```

### Save LLM Configuration

```http
POST /api/settings/llm-config
Content-Type: application/json

{
  "model": "gpt-4o",
  "maxTokens": 8000,
  "temperature": 0.5,
  "topP": 0.9,
  "frequencyPenalty": 0.3,
  "presencePenalty": 0.2
}
```

**Response**:
```json
{
  "success": true,
  "message": "LLM configuration saved"
}
```

### Reset to Defaults

```http
POST /api/settings/llm-config/reset
```

**Response**:
```json
{
  "success": true,
  "message": "LLM configuration reset to defaults"
}
```

## Database Schema

Settings are stored in the `app_settings` table:

```sql
CREATE TABLE app_settings (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR NOT NULL UNIQUE,
  value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Setting Keys

| Key | Type | Description |
|-----|------|-------------|
| `llm_model` | string | Selected model name |
| `llm_max_tokens` | number | Maximum tokens |
| `llm_temperature` | number | Temperature value |
| `llm_top_p` | number | Top P value |
| `llm_frequency_penalty` | number | Frequency penalty |
| `llm_presence_penalty` | number | Presence penalty |

## Security

### API Key Storage

OpenAI API keys are encrypted before storage using:
- **Algorithm**: AES-256-GCM
- **Key Derivation**: PBKDF2 with SHA-256
- **Salt**: Random 16 bytes per encryption
- **IV**: Random 12 bytes per encryption

The encryption key is derived from the `SESSION_SECRET` environment variable.

### Access Control

LLM configuration endpoints require:
- Authenticated user session
- Admin or elevated role permissions

## Usage Examples

### Optimizing for Survey Scoring

For consistent, objective scoring:

```json
{
  "model": "gpt-4o",
  "maxTokens": 2000,
  "temperature": 0.2,
  "topP": 1.0,
  "frequencyPenalty": 0,
  "presencePenalty": 0
}
```

### Generating Creative Insights

For exploratory analysis:

```json
{
  "model": "gpt-5",
  "maxTokens": 8000,
  "temperature": 0.9,
  "topP": 0.95,
  "frequencyPenalty": 0.5,
  "presencePenalty": 0.5
}
```

### Cost-Effective High-Volume Analysis

For processing many responses economically:

```json
{
  "model": "gpt-3.5-turbo",
  "maxTokens": 1000,
  "temperature": 0.5,
  "topP": 1.0,
  "frequencyPenalty": 0,
  "presencePenalty": 0
}
```

## Troubleshooting

### Analysis Taking Too Long

- Reduce `maxTokens`
- Switch to faster model (`gpt-4o-mini` or `gpt-3.5-turbo`)

### Responses Are Too Repetitive

- Increase `frequencyPenalty` (0.3 - 0.7)
- Increase `presencePenalty` (0.2 - 0.5)

### Responses Are Too Random/Incoherent

- Lower `temperature` (0.3 - 0.5)
- Lower `topP` (0.8 - 0.9)
- Reduce penalty values

### Responses Are Too Short

- Increase `maxTokens`
- Slightly increase `temperature`

### API Rate Limits

- Switch to a model with higher rate limits
- Reduce `maxTokens` to speed up responses
- Consider batch processing for large datasets

## Best Practices

1. **Start with defaults**: The default configuration is optimized for general survey analysis
2. **Make incremental changes**: Adjust one parameter at a time to understand its effect
3. **Test before production**: Run test analyses with different configurations
4. **Document your settings**: Note why specific configurations work for your use case
5. **Monitor costs**: Higher token limits and newer models cost more
6. **Reset when stuck**: Use the reset button to return to known-good defaults

## Version History

| Date | Version | Changes |
|------|---------|---------|
| 2026-02-03 | 1.0 | Initial LLM configuration system |
