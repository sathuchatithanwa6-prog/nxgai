import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';
export const maxDuration = 60;

const PROJECT_NAME = 'nxgai-published-sites';
const MAX_HTML_BYTES = 1_500_000;

export async function POST(req: Request) {
  try {
    const token = process.env.VERCEL_TOKEN;
    const teamId = process.env.VERCEL_TEAM_ID || 'team_livKSBwJJaS6202dMDzL5Nbq';
    const publishKey = process.env.NXGAI_PUBLISH_KEY;
    if (!token || !teamId || !publishKey) {
      return Response.json({
        error: 'ยังตั้งค่าระบบโฮสต์ไม่ครบ: ต้องเพิ่ม VERCEL_TOKEN, VERCEL_TEAM_ID และ NXGAI_PUBLISH_KEY ใน Vercel Environment Variables'
      }, { status: 503 });
    }

    const suppliedKey = req.headers.get('x-nxgai-publish-key') || '';
    if (suppliedKey.length !== publishKey.length ||
        !Buffer.from(suppliedKey).equals(Buffer.from(publishKey))) {
      return Response.json({ error: 'รหัสเผยแพร่ไม่ถูกต้อง' }, { status: 401 });
    }

    const body = await req.json();
    const html = typeof body?.html === 'string' ? body.html : '';
    if (!/^<!doctype html/i.test(html.trim()) && !/^<html[\s>]/i.test(html.trim())) {
      return Response.json({ error: 'ไม่พบไฟล์ HTML ที่สมบูรณ์ กรุณาสร้างเว็บไซต์ก่อน' }, { status: 400 });
    }

    const size = Buffer.byteLength(html, 'utf8');
    if (size > MAX_HTML_BYTES) {
      return Response.json({ error: 'ไฟล์เว็บไซต์มีขนาดใหญ่เกิน 1.5 MB' }, { status: 413 });
    }

    const response = await fetch(`https://api.vercel.com/v13/deployments?teamId=${encodeURIComponent(teamId)}&skipAutoDetectionConfirmation=1`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: PROJECT_NAME,
        target: 'preview',
        files: [{ file: 'index.html', data: html, encoding: 'utf-8' }],
        projectSettings: {
          framework: null,
          buildCommand: null,
          outputDirectory: null,
          installCommand: null,
          devCommand: null,
        },
        meta: { source: 'nxgai-website-builder', siteId: randomUUID() },
      }),
      cache: 'no-store',
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('nxgai Vercel deploy error:', response.status, result?.error?.message || result?.message);
      return Response.json({
        error: result?.error?.message || result?.message || `Vercel ปฏิเสธการเผยแพร่ (HTTP ${response.status})`
      }, { status: response.status >= 400 && response.status < 500 ? response.status : 502 });
    }

    const rawUrl = typeof result?.url === 'string' ? result.url : '';
    if (!rawUrl) {
      return Response.json({ error: 'Vercel รับคำขอแล้วแต่ยังไม่ส่ง URL กลับมา' }, { status: 502 });
    }

    return Response.json({
      url: rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`,
      deploymentId: result.id || null,
      status: result.readyState || result.status || 'QUEUED',
      project: PROJECT_NAME,
    });
  } catch (error) {
    console.error('nxgai publish error:', error);
    return Response.json({ error: 'เผยแพร่เว็บไซต์ไม่สำเร็จ กรุณาลองอีกครั้ง' }, { status: 500 });
  }
}
