export interface LLMConfig {
  model: string;
  maxTokens: number;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
}

export const defaultLLMConfig: LLMConfig = {
  model: "gpt-5",
  maxTokens: 4096,
  temperature: 0.7,
  topP: 1.0,
  frequencyPenalty: 0,
  presencePenalty: 0,
};

export const llmConfigKeys = [
  "llm_model",
  "llm_max_tokens",
  "llm_temperature",
  "llm_top_p",
  "llm_frequency_penalty",
  "llm_presence_penalty",
] as const;

export type LLMConfigKey = typeof llmConfigKeys[number];
