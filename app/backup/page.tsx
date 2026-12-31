'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Archive, Download, Upload, ShieldCheck } from 'lucide-react';

type BackupData = { app: 'NXGAI'; version: 1; createdAt: string; chats: unknown[]; plugins: unknown[] };

export default function BackupPage() {
  const [status, setStatus] = useState('');
  const [chatCount, setChatCount] = useState(0);
  const [pluginCount, setPluginCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const chats = JSON.parse(localStorage.getItem('nxgai:chat-history') || '[]');
      const plugins = JSON.parse(localStorage.getItem('nxgai:mcp-plugins') || '[]');
      setChatCount(Array.isArray(chats) ? chats.length : 0);
      setPluginCount(Array.isArray(plugins) ? plugins.length : 0);
      const snapshot: BackupData = { app: 'NXGAI', version: 1, createdAt: new Date().toISOString(), chats: Array.isArray(chats) ? chats : [], plugins: Array.isArray(plugins) ? plugins : [] };
      localStorage.setItem('nxgai:backup:last', JSON.stringify(snapshot));
    } catch { setStatus('อ่านข้อมูลในอุปกรณ์ไม่สำเร็จ'); }
  }, []);

  function exportBackup() {
    try {
      const chats = JSON.parse(localStorage.getItem('nxgai:chat-history') || '[]');
      const plugins = JSON.parse(localStorage.getItem('nxgai:mcp-plugins') || '[]');
      const data: BackupData = { app: 'NXGAI', version: 1, createdAt: new Date().toISOString(), chats: Array.isArray(chats) ? chats : [], plugins: Array.isArray(plugins) ? plugins : [] };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'nxgai-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('ส่งออกไฟล์สำรองเรียบร้อยแล้ว');
    } catch { setStatus('สร้างไฟล์สำรองไม่สำเร็จ'); }
  }

  async function importBackup(file?: File) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== 'NXGAI' || data?.version !== 1 || !Array.isArray(data.chats) || !Array.isArray(data.plugins)) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรอง NXGAI ที่รองรับ');
      const chats = data.chats.filter((item: any) => item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.messages));
      const plugins = data.plugins.filter((item: any) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.url === 'string' && item.url.startsWith('https://'));
      if (!window.confirm('กู้คืน ' + chats.length + ' แชท และ ' + plugins.length + ' รายการ MCP ใช่ไหม? ข้อมูลเดิมในเบราว์เซอร์จะถูกแทนที่')) return;
      localStorage.setItem('nxgai:chat-history', JSON.stringify(chats));
      localStorage.setItem('nxgai:mcp-plugins', JSON.stringify(plugins));
      const snapshot: BackupData = { app: 'NXGAI', version: 1, createdAt: new Date().toISOString(), chats, plugins };
      localStorage.setItem('nxgai:backup:last', JSON.stringify(snapshot));
      setChatCount(chats.length); setPluginCount(plugins.length);
      setStatus('กู้คืนข้อมูลเรียบร้อยแล้ว — กลับไปหน้าแชทเพื่อโหลดข้อมูลใหม่');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'อ่านไฟล์สำรองไม่สำเร็จ'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  }

  return (
    <main className="backup-root">
      <style jsx>{`
        .backup-root{min-height:100dvh;padding:28px 18px 60px;color:#f4f4f7;background:radial-gradient(ellipse at 50% -20%,#343044 0%,#17151f 48%,#0c0c11 100%);font-family:inherit}
        .backup-wrap{width:min(900px,100%);margin:0 auto}.back{display:inline-flex;align-items:center;gap:9px;color:#c7c3d2;text-decoration:none;padding:10px 0}
        .eyebrow{font-size:11px;letter-spacing:2px;color:#a69abf;margin:34px 0 10px}.heading{font-size:clamp(30px,6vw,46px);line-height:1.12;margin:0;font-weight:750}.heading span{display:block;color:#c3a8ff}.intro{color:#aaa7b5;line-height:1.7;max-width:650px;margin:14px 0 28px}
        .stats{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:20px}.stat{padding:12px 16px;border:1px solid #ffffff1c;border-radius:15px;background:#ffffff0a;color:#c9c5d2;font-size:13px}.stat b{color:#fff;margin-right:5px}
        .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.card{border:1px solid #ffffff1c;border-radius:22px;background:linear-gradient(145deg,#ffffff12,#ffffff06);padding:22px;box-shadow:0 18px 55px #0003;backdrop-filter:blur(18px);min-width:0}
        .symbol{width:44px;height:44px;display:grid;place-items:center;border-radius:14px;background:#a88bff20;color:#c9b5ff}.card h2{font-size:18px;margin:17px 0 8px}.card p{font-size:13px;color:#aaa7b5;line-height:1.65;min-height:62px;margin:0 0 18px}
        .action{display:inline-flex;align-items:center;justify-content:center;gap:9px;width:100%;border:0;border-radius:13px;padding:13px 16px;background:linear-gradient(100deg,#9875ed,#7354c8);color:white;font-weight:650;font-size:14px;cursor:pointer}.action.alt{background:#ffffff12;border:1px solid #ffffff24}.note{margin-top:17px;padding:17px;border:1px solid #ffffff1c;border-radius:17px;background:#ffffff08;color:#bcb8c7;font-size:13px;line-height:1.7}.note strong{color:#e8ddff}.status{margin-top:16px;color:#d7c7ff;font-size:13px;min-height:22px}
        @media(max-width:600px){.backup-root{padding:18px 14px 45px}.grid{grid-template-columns:1fr}.card p{min-height:0}.eyebrow{margin-top:25px}.heading{font-size:34px}}
      `}</style>
      <div className="backup-wrap">
        <Link className="back" href="/"><ArrowLeft size={18}/> กลับหน้า NXGAI</Link>
        <p className="eyebrow">DATA SAFETY · RECOVERY</p>
        <h1 className="heading">สำรองและ<span>กู้คืนข้อมูล</span></h1>
        <p className="intro">เก็บประวัติแชทและรายการ MCP เป็นไฟล์สำรอง เพื่อย้ายอุปกรณ์หรือกู้คืนเมื่อข้อมูลในเบราว์เซอร์สูญหาย</p>
        <div className="stats"><div className="stat"><b>{chatCount}</b> แชท</div><div className="stat"><b>{pluginCount}</b> รายการ MCP</div><div className="stat"><ShieldCheck size={14} style={{display:'inline',verticalAlign:'-2px'}}/> สำรองในอุปกรณ์</div></div>
        <section className="grid">
          <article className="card"><div className="symbol"><Archive size={22}/></div><h2>สำรองข้อมูล</h2><p>ดาวน์โหลดประวัติแชทและรายการ MCP ทั้งหมดเป็นไฟล์ JSON เพื่อนำไปเก็บไว้นอกเบราว์เซอร์</p><button className="action" onClick={exportBackup}><Download size={17}/> ดาวน์โหลดไฟล์สำรอง</button></article>
          <article className="card"><div className="symbol"><Upload size={22}/></div><h2>กู้คืนข้อมูล</h2><p>เลือกไฟล์ JSON ที่เคยส่งออกจาก NXGAI ระบบจะตรวจสอบก่อนเขียนข้อมูลกลับลงในอุปกรณ์</p><input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={event => { void importBackup(event.target.files?.[0]); }}/><button className="action alt" onClick={() => fileRef.current?.click()}><Upload size={17}/> เลือกไฟล์สำรอง</button></article>
        </section>
        <div className="note"><strong>ข้อจำกัดที่ควรรู้</strong><br/>สำเนาอัตโนมัติอยู่ในเบราว์เซอร์เครื่องเดิม ไม่ใช่คลาวด์ หากล้างข้อมูลเว็บไซต์หรือเปลี่ยนอุปกรณ์ ต้องใช้ไฟล์ JSON ที่ดาวน์โหลดไว้ ส่วนโค้ดเว็บไซต์มีประวัติเวอร์ชันใน GitHub อยู่แล้ว การสำรองนี้ยังไม่รวมรหัสผ่านหรือ API key</div>
        <p className="status" role="status">{status}</p>
      </div>
    </main>
  );
}
