import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT = 60 * 1000;
const RETRY_AFTER = 2000;
const MAX_OUTPUT_TOKENS = 8000;

function failure(status, code, details) {
  console.error(`Gemini: ${code} (${details})`);
  return new ApiError(status, code, 'The AI service could not answer');
}

function failedRequest(status, error) {
  const reason = error?.details?.find?.((item) => item.reason)?.reason ?? '';
  const details = `HTTP ${status} ${error?.status ?? ''} ${reason}`;
  // Google answers a wrong key with 400, not 401.
  if (status === 401 || status === 403 || reason.startsWith('API_KEY_')) {
    return failure(502, 'AI_KEY_INVALID', details);
  }
  if (status === 429) return failure(503, 'AI_QUOTA', details);
  if (status >= 500) return failure(503, 'AI_UNAVAILABLE', details);
  return failure(502, 'AI_MISCONFIGURED', details);
}

export async function askAi({ schema, instructions, input }) {
  const { apiKey, model } = env.gemini;
  if (!apiKey) throw new ApiError(503, 'AI_NOT_CONFIGURED', 'GEMINI_API_KEY is not set');

  const { $schema, ...jsonSchema } = z.toJSONSchema(schema);
  const send = (signal) =>
    fetch(`${URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      // In a header, not in the address: addresses end up in logs.
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
      signal,
    });

  let response;
  let body;
  try {
    const signal = AbortSignal.timeout(TIMEOUT);
    response = await send(signal);
    if (response.status === 503) {
      await wait(RETRY_AFTER);
      response = await send(signal);
    }
    body = await response.text();
  } catch (error) {
    if (error.name === 'TimeoutError') throw failure(504, 'AI_TIMEOUT', 'no answer in time');
    throw failure(503, 'AI_UNAVAILABLE', error.cause?.code ?? error.name);
  }

  let data = null;
  try {
    data = JSON.parse(body);
  } catch {
    // Handled below: an answer that is not JSON has no data.
  }
  if (!response.ok) throw failedRequest(response.status, data?.error);
  return readAnswer(data, schema);
}

function readAnswer(data, schema) {
  const invalid = (details) => failure(502, 'AI_INVALID_RESPONSE', details);
  const candidate = data?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') {
    const reason = candidate?.finishReason ?? data?.promptFeedback?.blockReason;
    throw invalid(reason ?? 'no answer');
  }
  const parts = Array.isArray(candidate.content?.parts) ? candidate.content.parts : [];
  const text = parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join('');
  try {
    return schema.parse(JSON.parse(text));
  } catch (error) {
    throw invalid(error.name);
  }
}
