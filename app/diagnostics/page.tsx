'use client';

import { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Copy, RefreshCw, Smartphone } from 'lucide-react';

export default function DiagnosticsPage() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState('ยังไม่ได้ตรวจสอบ');
  const [report, setReport] = useState('');
  const [copied, setCopied] = useState(false);

  async function run() {
    if (running) return;
    setRunning(true);
    setCopied(false);
    setStatus('กำลังตรวจสอบระบบและทดสอบ AI จริง...');
    const started = performance.now();
    let apiStatus = 'เชื่อมต่อไม่ได้';
    let apiElapsed = 'ไม่ทราบ';
    let server: Record<string, unknown> = {};
    try {
      const apiStarted = performance.now();
      const response = await fetch('/api/diagnostics', { cache: 'no-store' });
      apiElapsed = Math.round(performance.now() - apiStarted) + ' ms';
      apiStatus = 'HTTP ' + response.status;
      server = await response.json().catch(() => ({}));
    } catch (error) {
      apiStatus = error instanceof Error ? error.message : 'Network error';
    }
    let aiStatus = 'ยังไม่ได้ทดสอบ';
    let aiTime = 'ไม่ทราบ';
    let aiMessage = '';
    let multiTurn = 'ไม่ทราบ';
    let aiAnswer = '';
    try {
      const aiStarted = performance.now();
      const response = await fetch('/api/diagnostics', { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(55000) });
      const result = await response.json().catch(() => ({}));
      aiTime = Math.round(performance.now() - aiStarted) + ' ms';
      aiStatus = result.ok ? 'ตอบกลับสำเร็จ' : 'ไม่สำเร็จ (' + String(result.error || 'UNKNOWN') + ')';
      aiMessage = String(result.message || '');
      multiTurn = result.multiTurnPassed === true ? 'ผ่าน' : result.multiTurnPassed === false ? 'ไม่ผ่าน' : 'ไม่มีผลตรวจ';
      aiAnswer = String(result.answer || '');
    } catch (error) {
      aiStatus = 'เชื่อมต่อทดสอบ AI ไม่ได้';
      aiMessage = error instanceof Error ? error.message : 'Network error';
    }
    const elapsed = Math.round(performance.now() - started);
    const root = document.documentElement;
    const body = document.body;
    const docHeight = Math.max(root.scrollHeight, body.scrollHeight);
    const viewportHeight = window.innerHeight;
    const lines = [
      'NXGAI DIAGNOSTIC REPORT',
      'เวลา: ' + new Date().toISOString(),
      'เว็บไซต์: ' + location.origin,
      'เบราว์เซอร์: ' + navigator.userAgent,
      'ออนไลน์: ' + (navigator.onLine ? 'ใช่' : 'ไม่ใช่'),
      'ขนาดหน้าจอ: ' + screen.width + 'x' + screen.height,
      'พื้นที่หน้าเว็บ: ' + root.clientWidth + 'x' + root.clientHeight,
      'ความสูงเอกสาร: ' + docHeight + 'px',
      'ความสูงหน้าต่าง: ' + viewportHeight + 'px',
      'เลื่อนหน้าแนวตั้งได้: ' + (docHeight > viewportHeight ? 'ใช่' : 'ไม่'),
      'ตำแหน่งเลื่อนปัจจุบัน: ' + window.scrollY + 'px',
      'Diagnostics API: ' + apiStatus,
      'เวลาตอบกลับ API: ' + apiElapsed,
      'เวลาตรวจทั้งหมด: ' + elapsed + ' ms',
      'Server: ' + String(server.status || 'ไม่ทราบ'),
      'AI key configured: ' + String(server.aiKeyConfigured ?? 'ไม่ทราบ'),
      'AI provider: ' + String(server.aiProvider || 'ไม่ทราบ'),
      'AI model: ' + String(server.aiModel || 'ไม่ทราบ'),
      'Vision model configured: ' + String(server.visionModelConfigured ?? 'ไม่ทราบ'),
      'Deployment: ' + String(server.deployment || 'ไม่ทราบ'),
      'ทดสอบ AI จริง: ' + aiStatus,
      'เวลาตอบกลับ AI: ' + aiTime,
      'ผลทดสอบบทสนทนาหลายข้อความ: ' + multiTurn,
      'คำตอบจาก AI: ' + (aiAnswer || 'ไม่มี'),
      'รายละเอียดข้อผิดพลาด AI: ' + (aiMessage || 'ไม่มี'),
      'หมายเหตุ: การทดสอบ AI ส่งคำขอสั้น ๆ ไปยังผู้ให้บริการจริง โดยไม่แสดง API key',
    ];
    setReport(lines.join('\n'));
    setStatus(apiStatus === 'HTTP 200' && aiStatus === 'ตอบกลับสำเร็จ' && multiTurn === 'ผ่าน' ? 'ระบบ API และบทสนทนาหลายข้อความผ่าน'  : 'ตรวจเสร็จแล้ว พบรายการที่ต้องตรวจต่อ');
    setRunning(false);
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setStatus('คัดลอกรายงานแล้ว');
    } catch {
      setStatus('คัดลอกอัตโนมัติไม่ได้ กรุณากดค้างที่รายงานแล้วเลือกคัดลอก');
    }
  }

  return (
    <main className="diagnostics-page">
      <section className="diagnostics-heading">
        <p className="eyebrow">SYSTEM CHECK · REPORT</p>
        <h1>ตรวจสอบ <span>ปัญหาเว็บไซต์</span></h1>
        <p>ตรวจการแสดงผลบนมือถือ สถานะ API และทดลองให้โมเดล AI ตอบกลับจริง จากนั้นคัดลอกรายงานเพื่อส่งตรวจต่อได้</p>
      </section>
      <section className="diagnostics-card">
        <div className="diagnostics-card-title"><Activity size={22}/><div><strong>การตรวจสอบระบบ</strong><span>{status}</span></div></div>
        <div className="diagnostic-facts">
          <div><Smartphone size={18}/><span>ขนาดหน้าจอและการเลื่อนหน้าเว็บ</span></div>
          <div><CheckCircle2 size={18}/><span>สถานะ API และทดลองตอบกลับจาก AI จริง</span></div>
          <div><AlertTriangle size={18}/><span>ตรวจชื่อผู้ให้บริการและโมเดล โดยไม่เปิดเผยรหัสลับ</span></div>
        </div>
        <button className="diagnostic-run" onClick={run} disabled={running}>
          {running ? <><span className="spinner"/> กำลังตรวจสอบ...</> : <><RefreshCw size={17}/> เริ่มตรวจสอบ</>}
        </button>
      </section>
      {report && <section className="diagnostics-result">
        <div className="diagnostics-result-head"><strong>รายงานผลตรวจสอบ</strong><button onClick={copyReport}><Copy size={16}/>{copied ? 'คัดลอกแล้ว' : 'คัดลอกรายงาน'}</button></div>
        <pre>{report}</pre>
      </section>}
      <p className="diagnostics-note">การทดสอบ AI จะส่งข้อความสั้น ๆ ไปยังผู้ให้บริการจริง โดยไม่แสดง API key ส่วนการตรวจเลื่อนหน้าจะวัดความสูงเอกสารเทียบกับความสูงหน้าจอ</p>
    </main>
  );
}
