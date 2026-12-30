import { createOpenAI } from '@ai-sdk/openai';
import { streamText, type ModelMessage } from 'ai';

export const runtime = 'nodejs';
export const maxDuration = 60;

function getProvider() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.AI_BASE_URL;

  if (!apiKey) {
    throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  }

  return createOpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessages = body?.messages;

    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 50) {
      return Response.json({ error: 'รูปแบบข้อความไม่ถูกต้อง' }, { status: 400 });
    }

    const messages: ModelMessage[] = rawMessages.map((item: { role?: string; content?: unknown }) => {
      const role = item?.role;
      const content = typeof item?.content === 'string' ? item.content : '';
      if (!['user', 'assistant', 'system'].includes(String(role)) || !content.trim()) {
        throw new Error('INVALID_MESSAGE');
      }
      return { role: role as 'user' | 'assistant' | 'system', content };
    });

    const totalChars = messages.reduce((sum, item) => sum + (typeof item.content === 'string' ? item.content.length : 0), 0);
    if (totalChars > 30000) {
      return Response.json({ error: 'ข้อความยาวเกินกำหนด กรุณาเริ่มบทสนทนาใหม่' }, { status: 413 });
    }

    const openai = getProvider();
    const model = process.env.AI_MODEL || 'gpt-4o-mini';
    const result = streamText({
      model: openai(model),
      messages,
      maxRetries: 1,
      abortSignal: req.signal,
    });

    return result.toTextStreamResponse();
  } catch (error) {
    if (error instanceof Error && error.message === 'AI_PROVIDER_NOT_CONFIGURED') {
      return Response.json(
        { error: 'ยังไม่ได้ตั้งค่าผู้ให้บริการ AI: เพิ่ม AI_API_KEY และตั้ง AI_BASE_URL / AI_MODEL ตามผู้ให้บริการ' },
        { status: 503 },
      );
    }
    if (error instanceof Error && error.message === 'INVALID_MESSAGE') {
      return Response.json({ error: 'พบข้อความที่มีรูปแบบไม่ถูกต้อง' }, { status: 400 });
    }
    console.error('nxgai chat error:', error);
    return Response.json({ error: 'ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่' }, { status: 500 });
  }
}
