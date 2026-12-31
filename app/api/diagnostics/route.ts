import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function settings() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.AI_BASE_URL || 'https://api.opentyphoon.ai/v1';
  let provider = 'unknown';
  try { provider = new URL(baseURL).host; } catch { provider = 'invalid-provider-url'; }
  return {
    apiKey,
    baseURL,
    provider,
    model: process.env.AI_TEXT_MODEL || process.env.AI_MODEL || 'typhoon-v2.1-12b-instruct',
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
  const timeout = setTimeout(() => controller.abort(), 50000);
  try {
    const provider = createOpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });
    const started = Date.now();
    const conversation = [
      { role: 'user' as const, content: 'จำรหัสทดสอบนี้ไว้: NXG-482' },
      { role: 'assistant' as const, content: 'รับทราบ รหัสทดสอบคือ NXG-482' },
      { role: 'user' as const, content: 'รหัสทดสอบที่ฉันให้ไว้คืออะไร? ตอบเฉพาะรหัส' },
    ];
    const result = await generateText({
      model: provider.chat(config.model),
      system: 'ตอบตามบริบทของบทสนทนาอย่างแม่นยำ',
      messages: conversation,
      maxOutputTokens: 32,
      temperature: 0,
      maxRetries: 0,
      abortSignal: controller.signal,
    });
    const answer = result.text.trim();
    const multiTurnPassed = /NXG-482/i.test(answer);
    return Response.json({
      ok: multiTurnPassed,
      test: 'multi_turn_context',
      provider: config.provider,
      model: config.model,
      elapsedMs: Date.now() - started,
      responseReceived: Boolean(answer),
      multiTurnPassed,
      answer: answer.slice(0, 100),
      error: multiTurnPassed ? undefined : 'MULTI_TURN_CONTEXT_NOT_CONFIRMED',
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    const detail = error as { name?: string; message?: string; statusCode?: number };
    console.error('nxgai diagnostics multi-turn probe failed', {
      name: detail?.name,
      message: detail?.message,
      statusCode: detail?.statusCode,
    });
    return Response.json({
      ok: false,
      test: 'multi_turn_context',
      provider: config.provider,
      model: config.model,
      error: detail?.statusCode ? 'AI_PROVIDER_HTTP_' + detail.statusCode : detail?.name === 'AbortError' ? 'AI_PROVIDER_TIMEOUT' : 'AI_PROVIDER_REQUEST_FAILED',
      message: detail?.message?.slice(0, 240) || 'AI provider request failed',
    }, { status: 502, headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } finally {
    clearTimeout(timeout);
  }
}
