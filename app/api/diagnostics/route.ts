import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

function settings() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.AI_BASE_URL || 'https://api.opentyphoon.ai/v1';
  let provider = 'unknown';
  try { provider = new URL(baseURL).host; } catch { provider = 'invalid-provider-url'; }
  return {
    apiKey,
    baseURL,
    provider,
    model: process.env.AI_MODEL || 'typhoon-v2.5-30b-a3-instruct',
  };
}

export async function GET() {
  const config = settings();
  return Response.json({
    status: 'ok',
    service: 'nxgai-diagnostics',
    timestamp: new Date().toISOString(),
    runtime: process.version,
    aiKeyConfigured: Boolean(config.apiKey),
    aiProvider: config.provider,
    aiModel: config.model,
    visionModelConfigured: Boolean(process.env.AI_VISION_MODEL),
    deployment: process.env.VERCEL_ENV || 'unknown',
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function POST() {
  const config = settings();
  if (!config.apiKey) {
    return Response.json({ ok: false, error: 'AI_API_KEY_NOT_CONFIGURED' }, { status: 503 });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const provider = createOpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });
    const started = Date.now();
    const result = await generateText({
      model: provider.chat(config.model),
      prompt: 'ตอบกลับเพียงคำว่า OK',
      maxOutputTokens: 8,
      maxRetries: 0,
      abortSignal: controller.signal,
    });
    return Response.json({
      ok: Boolean(result.text.trim()),
      provider: config.provider,
      model: config.model,
      elapsedMs: Date.now() - started,
      responseReceived: Boolean(result.text.trim()),
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    const detail = error as { name?: string; message?: string; statusCode?: number };
    console.error('nxgai diagnostics AI probe failed', {
      name: detail?.name,
      message: detail?.message,
      statusCode: detail?.statusCode,
    });
    return Response.json({
      ok: false,
      provider: config.provider,
      model: config.model,
      error: detail?.statusCode ? 'AI_PROVIDER_HTTP_' + detail.statusCode : detail?.name === 'AbortError' ? 'AI_PROVIDER_TIMEOUT' : 'AI_PROVIDER_REQUEST_FAILED',
      message: detail?.message?.slice(0, 240) || 'AI provider request failed',
    }, { status: 502, headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } finally {
    clearTimeout(timeout);
  }
}
