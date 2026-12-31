export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.AI_BASE_URL || 'https://api.opentyphoon.ai/v1';
  let provider = 'unknown';
  try { provider = new URL(baseURL).host; } catch { provider = 'invalid-provider-url'; }

  return Response.json({
    status: 'ok',
    service: 'nxgai-diagnostics',
    timestamp: new Date().toISOString(),
    runtime: process.version,
    aiKeyConfigured: Boolean(apiKey),
    aiProvider: provider,
    aiModel: process.env.AI_MODEL || 'typhoon-v2.5-30b-a3-instruct',
    visionModelConfigured: Boolean(process.env.AI_VISION_MODEL),
    deployment: process.env.VERCEL_ENV || 'unknown',
  }, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
