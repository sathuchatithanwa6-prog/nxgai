import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

export const runtime = 'nodejs';
export const maxDuration = 60;

function provider() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  return createOpenAI({ apiKey, baseURL: process.env.AI_BASE_URL || 'https://api.opentyphoon.ai/v1' });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const existingHtml = typeof body?.existingHtml === 'string' ? body.existingHtml.slice(0, 45000) : '';
    if (!prompt || prompt.length > 5000) return Response.json({ error: 'กรุณาใส่รายละเอียดเว็บไซต์ (ไม่เกิน 5,000 ตัวอักษร)' }, { status: 400 });

    const ai = provider();
    const result = await generateText({
      model: ai.chat(process.env.AI_MODEL || 'typhoon-v2.5-30b-a3b-instruct'),
      system: [
        'You are nxgai, a senior frontend engineer and product designer.',
        'Create complete, polished, responsive single-file websites from the user request.',
        'If the user does not specify a color theme, use a refined dark black-and-white theme by default. If the user asks for a light theme or provides light-theme CSS, preserve that choice.',
        'Return ONLY a complete HTML document beginning with <!doctype html>. No markdown fences, no explanations.',
        'Put all CSS in a style element and any necessary JavaScript in a script element.',
        'Use semantic accessible HTML, responsive layouts, tasteful motion, good typography, and functional interactions.',
        'Do not use external build tools, imports, or frameworks. Use browser-native HTML, CSS, and JavaScript.',
        'Never include secrets, tracking scripts, credential collection, or harmful code.',
        'When editing existing HTML, preserve working features and make the smallest complete change requested.',
        'The result must work when opened as a standalone HTML file.',
      ].join(' '),
      prompt: existingHtml
        ? `Modify this existing website according to the request. Preserve everything not asked to change.\n\nREQUEST:\n${prompt}\n\nEXISTING HTML:\n${existingHtml}`
        : `Build a complete website from this brief:\n${prompt}`,
      maxRetries: 1,
    });
    let html = result.text.trim().replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/, '');
    if (!/^<!doctype html/i.test(html) && !/^<html[\s>]/i.test(html)) {
      return Response.json({ error: 'ผลลัพธ์จาก AI ไม่ใช่เอกสาร HTML ที่สมบูรณ์ กรุณาลองอธิบายใหม่' }, { status: 502 });
    }
    return Response.json({ html });
  } catch (error) {
    if (error instanceof Error && error.message === 'AI_PROVIDER_NOT_CONFIGURED') {
      return Response.json({ error: 'ยังไม่ได้เชื่อมต่อผู้ให้บริการ AI กรุณาตั้งค่า AI_API_KEY ใน Vercel ก่อน' }, { status: 503 });
    }
    console.error('nxgai build error:', error);
    return Response.json({ error: 'AI สร้างเว็บไซต์ไม่สำเร็จในขณะนี้ กรุณาลองอีกครั้ง' }, { status: 500 });
  }
}
