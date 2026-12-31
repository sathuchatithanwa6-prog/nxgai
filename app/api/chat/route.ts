import { createOpenAI } from '@ai-sdk/openai';
import { streamText, type ModelMessage } from 'ai';

export const runtime = 'nodejs';
export const maxDuration = 60;

function getProvider() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.AI_BASE_URL || 'https://api.opentyphoon.ai/v1';
  if (!apiKey) throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  return createOpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessages = body?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 30) {
      return Response.json({ error: 'รูปแบบข้อความไม่ถูกต้อง' }, { status: 400 });
    }

    // Ignore empty assistant placeholders that can be saved when a user leaves
    // the chat while a streamed response is still loading.
    const usableMessages = rawMessages.filter((item: { role?: string; content?: unknown }) =>
      !(item?.role === 'assistant' && typeof item.content === 'string' && !item.content.trim())
    );
    if (usableMessages.length === 0) {
      return Response.json({ error: 'ยังไม่มีข้อความที่ส่งให้ AI กรุณาพิมพ์ข้อความใหม่' }, { status: 400 });
    }
    const recentMessages = usableMessages.slice(-12);
    const messages: ModelMessage[] = recentMessages.map((item: { role?: string; content?: unknown }) => {
      const role = item?.role;
      if (!['user', 'assistant'].includes(String(role))) throw new Error('INVALID_MESSAGE');

      if (typeof item.content === 'string') {
        if (!item.content.trim()) throw new Error('INVALID_MESSAGE');
        return { role: role as 'user' | 'assistant', content: item.content };
      }

      if (role !== 'user' || !Array.isArray(item.content) || item.content.length === 0) {
        throw new Error('INVALID_MESSAGE');
      }

      const parts = item.content.map((part: { type?: string; text?: string; image?: string }) => {
        if (part?.type === 'text' && typeof part.text === 'string') {
          return { type: 'text' as const, text: part.text };
        }
        if (part?.type === 'image' && typeof part.image === 'string' &&
            /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(part.image) &&
            part.image.length <= 8_000_000) {
          return { type: 'image' as const, image: part.image };
        }
        throw new Error('INVALID_MESSAGE');
      });

      const hasImage = parts.some(part => part.type === 'image');
      const hasText = parts.some(part => part.type === 'text' && part.text.trim());
      if (!hasImage && !hasText) throw new Error('INVALID_MESSAGE');
      if (hasImage && !hasText) {
        parts.unshift({ type: 'text' as const, text: 'โปรดตรวจสอบภาพที่แนบมา อธิบายสิ่งที่มองเห็นอย่างถูกต้อง และตอบเป็นภาษาเดียวกับผู้ใช้ หากภาพไม่ชัดเจนให้บอกตามตรง' });
      }
      return { role: 'user' as const, content: parts };
    });

    const totalChars = messages.reduce((sum, item) => {
      if (typeof item.content === 'string') return sum + item.content.length;
      return sum + item.content.reduce((total, part) => total + (part.type === 'text' ? part.text.length : 0), 0);
    }, 0);
    if (totalChars > 24000) return Response.json({ error: 'ข้อความยาวเกินกำหนด กรุณาเริ่มบทสนทนาใหม่' }, { status: 413 });

    const hasImages = rawMessages.some((item: { content?: unknown }) =>
      Array.isArray(item.content) && item.content.some((part: { type?: string }) => part?.type === 'image')
    );
    const visionModel = process.env.AI_VISION_MODEL;
    if (hasImages && !visionModel) {
      return Response.json({ error: 'ยังไม่ได้ตั้งค่า AI_VISION_MODEL สำหรับโมเดลที่รองรับภาพใน Vercel' }, { status: 503 });
    }

    const openai = getProvider();
    const modelName = hasImages ? visionModel! : ('typhoon-v2.5-30b-a3b-instruct');
    const result = streamText({
      model: openai.chat(modelName),
      system: `คุณคือ NXGAI ผู้ช่วยสนทนาอเนกประสงค์
กฎสำคัญในการสนทนา:
1. ตอบข้อความล่าสุดของผู้ใช้โดยตรง และยึดเจตนาของข้อความล่าสุดเป็นหลัก
2. ห้ามเปลี่ยนหัวข้อเอง ห้ามหยิบเรื่องเก่าหรือโครงการอื่นมาพูด หากผู้ใช้ไม่ได้ถามหรือไม่ได้เกี่ยวข้องกับคำขอล่าสุด
3. ใช้ประวัติแชทเพื่อเข้าใจบริบทเท่านั้น ไม่ใช่เพื่อเปลี่ยนคำถามปัจจุบันให้เป็นหัวข้อก่อนหน้า
4. หากผู้ใช้กำลังแก้ไขหรือชี้แจงคำพูดก่อนหน้า ให้ตีความตามคำชี้แจงล่าสุดและยอมรับเมื่อเข้าใจผิด
5. หากคำขอไม่ชัดเจน ให้ถามเฉพาะประเด็นที่จำเป็น ห้ามเดาแล้วตอบคนละเรื่อง
6. ตอบภาษาเดียวกับผู้ใช้ และให้คำตอบตรงประเด็นก่อนรายละเอียดเพิ่มเติม
7. ห้ามอ้างว่าทำงานกับเว็บไซต์ ไฟล์ บัญชี หรือบริการภายนอกแล้ว หากไม่มีเครื่องมือและผลยืนยันจริง
8. เมื่อได้รับภาพ ให้วิเคราะห์ภาพที่แนบมาโดยตรง และระบุอย่างตรงไปตรงมาหากมองไม่ชัด
`,
      messages,
      maxRetries: 0,
      maxOutputTokens: 1024,
      temperature: 0.3,
      abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(50000)]),
      onError({ error }) {
        const detail = error as { name?: string; message?: string; statusCode?: number; responseBody?: string };
        console.error('nxgai provider stream error', {
          model: modelName,
          name: detail?.name,
          message: detail?.message,
          statusCode: detail?.statusCode,
          responseBody: detail?.responseBody?.slice(0, 1200),
        });
      },
    });
    return result.toTextStreamResponse({
      headers: {
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'AI_PROVIDER_NOT_CONFIGURED') {
      return Response.json({ error: 'ยังไม่ได้ตั้งค่าผู้ให้บริการ AI กรุณาตั้งค่า AI_API_KEY ใน Vercel' }, { status: 503 });
    }
    if (error instanceof Error && error.message === 'INVALID_MESSAGE') {
      return Response.json({ error: 'พบข้อความที่มีรูปแบบไม่ถูกต้อง' }, { status: 400 });
    }
    console.error('nxgai chat request error:', error);
    return Response.json({ error: 'ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่' }, { status: 500 });
  }
}
