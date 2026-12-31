'use client';

import './hosting.css';
import { FormEvent, useCallback, useState } from 'react';

type Service = { id: string; name: string; deployment: { id: string; status: string; createdAt: string } | null };
type HostingData = { connected: boolean; project: { id: string; name: string }; environmentId: string; services: Service[] };

export default function HostingPage() {
  const [key, setKey] = useState('');
  const [data, setData] = useState<HostingData | null>(null);
  const [name, setName] = useState('');
  const [sourceType, setSourceType] = useState<'repo' | 'image'>('repo');
  const [sourceValue, setSourceValue] = useState('');
  const [branch, setBranch] = useState('main');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const request = useCallback(async (method: 'GET' | 'POST', body?: Record<string, string>) => {
    const response = await fetch('/api/hosting', {
      method,
      headers: { 'Content-Type': 'application/json', 'x-nxgai-hosting-key': key },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'คำขอไม่สำเร็จ');
    return result;
  }, [key]);

  async function loadServices() {
    if (!key.trim() || loading) return;
    setLoading(true); setError(''); setNotice('');
    try {
      const result = await request('GET');
      setData(result);
      setNotice('เชื่อมต่อระบบ Hosting จริงแล้ว');
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : 'เชื่อมต่อไม่สำเร็จ');
    } finally { setLoading(false); }
  }

  async function createService(event: FormEvent) {
    event.preventDefault();
    if (creating) return;
    setCreating(true); setError(''); setNotice('');
    try {
      const result = await request('POST', { action: 'create', name, sourceType, sourceValue, branch });
      setNotice('ส่งคำสั่งสร้างบริการ ' + (result.service?.name || name) + ' ไปยัง Railway แล้ว');
      setName(''); setSourceValue('');
      await loadServices();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'สร้างบริการไม่สำเร็จ');
    } finally { setCreating(false); }
  }

  async function serviceAction(service: Service, action: 'start' | 'redeploy') {
    if (busyId) return;
    setBusyId(service.id); setError(''); setNotice('');
    try {
      await request('POST', { action, serviceId: service.id });
      setNotice((action === 'start' ? 'ส่งคำสั่งเริ่ม ' : 'ส่งคำสั่ง Deploy ใหม่สำหรับ ') + service.name + ' แล้ว');
      await loadServices();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'สั่งงานไม่สำเร็จ');
    } finally { setBusyId(''); }
  }

  return (
    <main className="hosting-page">
      <header className="hosting-top">
        <a href="/" className="hosting-brand"><span className="hosting-mark">✳</span> NXGAI <span>/ HOSTING</span></a>
        <span className="hosting-live"><i /> RAILWAY CONTROL PLANE</span>
      </header>
      <section className="hosting-hero">
        <p className="hosting-eyebrow">REAL INFRASTRUCTURE · NOT A SIMULATION</p>
        <h1>โฮสต์ทุกโปรเจกต์<br /><span>ให้ทำงานจริง</span></h1>
        <p className="hosting-intro">สร้างและควบคุมบริการที่รันอยู่บน Railway จาก NXGAI โดยตรง</p>
      </section>
      <section className="hosting-card">
        <div className="hosting-card-head">
          <div><p className="hosting-kicker">01 / CONNECTION</p><h2>เชื่อมต่อ Hosting</h2></div>
          <span className={data ? 'hosting-status ready' : 'hosting-status'}>{data ? 'CONNECTED' : 'NOT CONNECTED'}</span>
        </div>
        <label className="hosting-label" htmlFor="hosting-key">รหัสควบคุม NXGAI Hosting</label>
        <input id="hosting-key" className="hosting-input" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder="กรอกรหัส NXGAI_HOSTING_KEY" />
        <button className="hosting-primary" onClick={loadServices} disabled={loading || !key.trim()}>{loading ? 'กำลังเชื่อมต่อ…' : 'เชื่อมต่อ Railway'}</button>
        {data && <p className="hosting-muted">โปรเจกต์: {data.project.name} · {data.services.length} บริการ</p>}
      </section>
      <section className="hosting-card">
        <div className="hosting-card-head"><div><p className="hosting-kicker">02 / NEW INSTANCE</p><h2>สร้างบริการใหม่</h2></div></div>
        <form onSubmit={createService} className="hosting-form">
          <label className="hosting-label" htmlFor="service-name">ชื่อบริการ</label>
          <input id="service-name" className="hosting-input" value={name} onChange={e => setName(e.target.value)} placeholder="เช่น my-discord-bot" required minLength={2} maxLength={48} />
          <label className="hosting-label">แหล่งที่มาของโปรเจกต์</label>
          <div className="hosting-switch">
            <button type="button" className={sourceType === 'repo' ? 'selected' : ''} onClick={() => setSourceType('repo')}>GitHub Repository</button>
            <button type="button" className={sourceType === 'image' ? 'selected' : ''} onClick={() => setSourceType('image')}>Docker Image</button>
          </div>
          <label className="hosting-label" htmlFor="source-value">{sourceType === 'repo' ? 'Repository (owner/name)' : 'Image name'}</label>
          <input id="source-value" className="hosting-input" value={sourceValue} onChange={e => setSourceValue(e.target.value)} placeholder={sourceType === 'repo' ? 'username/discord-bot' : 'node:22-alpine'} required />
          {sourceType === 'repo' && <><label className="hosting-label" htmlFor="branch">Branch</label><input id="branch" className="hosting-input" value={branch} onChange={e => setBranch(e.target.value)} placeholder="main" /></>}
          <button className="hosting-primary" type="submit" disabled={!data || creating || !name.trim() || !sourceValue.trim()}>{creating ? 'กำลังส่งคำสั่ง…' : 'สร้างบริการบน Railway'}</button>
          {!data && <p className="hosting-muted">เชื่อมต่อ Railway ก่อนจึงจะสร้างบริการได้</p>}
        </form>
      </section>
      <section className="hosting-card">
        <div className="hosting-card-head"><div><p className="hosting-kicker">03 / RUNNING SERVICES</p><h2>บริการของคุณ</h2></div><button className="hosting-refresh" onClick={loadServices} disabled={!data || loading}>รีเฟรช</button></div>
        {!data ? <div className="hosting-empty">เชื่อมต่อ Railway เพื่อโหลดบริการจริง</div> : data.services.length === 0 ? <div className="hosting-empty">ยังไม่มีบริการในโปรเจกต์นี้</div> : (
          <div className="hosting-services">
            {data.services.map(service => <article className="hosting-service" key={service.id}>
              <div className="hosting-service-main"><strong>{service.name}</strong><span>{service.deployment?.status || 'ยังไม่มี Deployment'}</span><small>{service.id}</small></div>
              <div className="hosting-actions">
                <button onClick={() => serviceAction(service, 'start')} disabled={!!busyId}>{busyId === service.id ? 'กำลังทำงาน…' : 'Deploy'}</button>
                <button onClick={() => serviceAction(service, 'redeploy')} disabled={!!busyId}>Restart / Redeploy</button>
              </div>
            </article>)}
          </div>
        )}
      </section>
      {(error || notice) && <div className={error ? 'hosting-alert error' : 'hosting-alert'}>{error || notice}</div>}
      <footer className="hosting-footer">NXGAI HOSTING · REAL RAILWAY API · API KEYS STAY SERVER-SIDE</footer>
    </main>
  );
}
