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
    setStatus('กำลังตรวจสอบระบบ...');
    const started = performance.now();
    let apiStatus = 'เชื่อมต่อไม่ได้';
    let server: Record<string, unknown> = {};
    try {
      const response = await fetch('/api/diagnostics', { cache: 'no-store' });
      apiStatus = 'HTTP ' + response.status;
      server = await response.json().catch(() => ({}));
    } catch (error) {
      apiStatus = error instanceof Error ? error.message : 'Network error';
    }
    const elapsed = Math.round(performance.now() - started);
    const root = document.documentElement;
    const lines = [
      'NXGAI DIAGNOSTIC REPORT',
      'เวลา: ' + new Date().toISOString(),
      'เว็บไซต์: ' + location.origin,
      'เบราว์เซอร์: ' + navigator.userAgent,
      'ออนไลน์: ' + (navigator.onLine ? 'ใช่' : 'ไม่ใช่'),
      'ขนาดหน้าจอ: ' + screen.width + 'x' + screen.height,
      'พื้นที่หน้าเว็บ: ' + root.clientWidth + 'x' + root.clientHeight,
      'ความสูงเนื้อหา: ' + root.scrollHeight + 'px',
      'เลื่อนหน้าแนวตั้งได้: ' + (root.scrollHeight > root.clientHeight ? 'ใช่' : 'ไม่'),
      'Diagnostics API: ' + apiStatus,
      'เวลาตอบกลับ: ' + elapsed + ' ms',
      'Server: ' + String(server.status || 'ไม่ทราบ'),
      'AI key configured: ' + String(server.aiKeyConfigured ?? 'ไม่ทราบ'),
      'AI provider: ' + String(server.aiProvider || 'ไม่ทราบ'),
      'AI model: ' + String(server.aiModel || 'ไม่ทราบ'),
      'Vision model configured: ' + String(server.visionModelConfigured ?? 'ไม่ทราบ'),
      'Deployment: ' + String(server.deployment || 'ไม่ทราบ'),
      'หมายเหตุ: การตรวจนี้ไม่ส่งข้อความไปยังโมเดล จึงไม่ยืนยันว่า AI ตอบได้จริง',
    ];
    setReport(lines.join('\n'));
    setStatus(apiStatus === 'HTTP 200' ? 'ตรวจสอบเสร็จแล้ว' : 'พบปัญหาการเชื่อมต่อ API');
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
        <p>ตรวจการแสดงผลบนมือถือ สถานะอินเทอร์เน็ต และการตอบกลับของ API NXGAI จากนั้นคัดลอกรายงานเพื่อส่งให้ผู้พัฒนาตรวจต่อได้</p>
      </section>
      <section className="diagnostics-card">
        <div className="diagnostics-card-title"><Activity size={22}/><div><strong>การตรวจสอบระบบ</strong><span>{status}</span></div></div>
        <div className="diagnostic-facts">
          <div><Smartphone size={18}/><span>ขนาดหน้าจอและการเลื่อนหน้าเว็บ</span></div>
          <div><CheckCircle2 size={18}/><span>สถานะ API และการตั้งค่าฝั่งเซิร์ฟเวอร์</span></div>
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
      <p className="diagnostics-note">ข้อจำกัด: หน้านี้ตรวจเฉพาะ NXGAI และอุปกรณ์ที่เปิดหน้านี้ ยังไม่ได้ตรวจเว็บไซต์ภายนอก เช่น Asanagi Umi โดยตรง และไม่อ่าน API key จริง</p>
    </main>
  );
}
