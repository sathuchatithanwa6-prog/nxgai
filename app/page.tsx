'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { Activity, ArrowUp, Bot, Code2, Compass, ExternalLink, Folder, ImagePlus, Library, Menu, MoreVertical, Plus, Search, Settings2, SlidersHorizontal, SquarePen, X } from 'lucide-react';

type Message = { role: 'user' | 'assistant'; content: string; images?: string[] };
type Mode = 'chat' | 'build' | 'plugins';
type McpPlugin = { id: string; name: string; url: string; createdAt: number };
type ChatSession = { id: string; title: string; messages: Message[]; updatedAt: number };

export default function Home() {
  const [mode, setMode] = useState<Mode>('chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [sessionsReady, setSessionsReady] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [html, setHtml] = useState('');
  const [buildPrompt, setBuildPrompt] = useState('');
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [plugins, setPlugins] = useState<McpPlugin[]>([]);
  const [pluginsLoaded, setPluginsLoaded] = useState(false);
  const [pluginName, setPluginName] = useState('');
  const [pluginUrl, setPluginUrl] = useState('');
  const [pluginError, setPluginError] = useState('');
  const [publishKey, setPublishKey] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState('');
  const [publishError, setPublishError] = useState('');
  const [publishStatus, setPublishStatus] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages, loading]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nxgai:chat-history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setChatSessions(parsed.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.messages)));
      }
    } catch { /* ignore invalid local history */ }
    finally { setSessionsReady(true); }
  }, []);
  useEffect(() => {
    if (!sessionsReady || messages.length === 0 || mode !== 'chat') return;
    const firstUserMessage = messages.find(message => message.role === 'user' && message.content.trim());
    const title = (firstUserMessage?.content || 'แชทใหม่').replace(/\s+/g, ' ').slice(0, 54);
    const id = activeChatId || crypto.randomUUID();
    if (!activeChatId) setActiveChatId(id);
    const safeMessages = messages.filter(message => message.role !== 'assistant' || message.content.trim()).map(message => ({ role: message.role, content: message.content } as Message));
    setChatSessions(current => [{ id, title, messages: safeMessages, updatedAt: Date.now() }, ...current.filter(item => item.id !== id)].slice(0, 60));
  }, [messages, mode, activeChatId, sessionsReady]);
  useEffect(() => {
    if (!sessionsReady) return;
    try { localStorage.setItem('nxgai:chat-history', JSON.stringify(chatSessions)); } catch { /* history remains in memory if storage is full */ }
  }, [chatSessions, sessionsReady]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nxgai:mcp-plugins');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setPlugins(parsed.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.url === 'string'));
      }
    } catch { /* ignore invalid local settings */ }
    finally { setPluginsLoaded(true); }
  }, []);
  useEffect(() => {
    if (!pluginsLoaded) return;
    try { localStorage.setItem('nxgai:mcp-plugins', JSON.stringify(plugins)); }
    catch { setPluginError('บันทึกข้อมูลในอุปกรณ์ไม่สำเร็จ'); }
  }, [plugins, pluginsLoaded]);

  function addPlugin(event: FormEvent) {
    event.preventDefault();
    const name = pluginName.trim();
    const rawUrl = pluginUrl.trim();
    if (!name || !rawUrl) { setPluginError('กรอกชื่อและ MCP link ให้ครบ'); return; }
    let parsed: URL;
    try { parsed = new URL(rawUrl); } catch { setPluginError('รูปแบบลิงก์ไม่ถูกต้อง'); return; }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      setPluginError('ใช้ลิงก์ HTTPS ที่ไม่มีข้อมูลล็อกอินฝังอยู่เท่านั้น'); return;
    }
    if (plugins.some(item => item.url === parsed.toString())) { setPluginError('มี MCP link นี้อยู่แล้ว'); return; }
    setPlugins(current => [...current, { id: crypto.randomUUID(), name, url: parsed.toString(), createdAt: Date.now() }]);
    setPluginName(''); setPluginUrl(''); setPluginError('');
  }

  function removePlugin(id: string) { setPlugins(current => current.filter(item => item.id !== id)); }

  function newChat() { setMessages([]); setActiveChatId(null); setInput(''); setImages([]); setError(''); setMode('chat'); setSidebarOpen(false); setMoreOpen(false); }

  function openChat(session: ChatSession) { setActiveChatId(session.id); setMessages(session.messages); setInput(''); setImages([]); setError(''); setMode('chat'); setSidebarOpen(false); }

  function deleteChat(id: string) { setChatSessions(current => current.filter(item => item.id !== id)); if (activeChatId === id) newChat(); }

  async function addImages(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files).filter(file => file.type.startsWith('image/')).slice(0, Math.max(0, 4 - images.length));
    const encoded = await Promise.all(selected.map(file => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('อ่านไฟล์ภาพไม่สำเร็จ'));
      reader.onerror = () => reject(new Error('อ่านไฟล์ภาพไม่สำเร็จ'));
      reader.readAsDataURL(file);
    })));
    setImages(current => [...current, ...encoded].slice(0, 4));
    if (imageInputRef.current) imageInputRef.current.value = '';
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if ((!text && images.length === 0) || loading) return;
    const attachedImages = [...images];
    const next = [...messages, { role: 'user' as const, content: text, images: attachedImages }];
    const payloadMessages = next.map(message => message.images?.length ? {
      role: message.role,
      content: [ ...(message.content ? [{ type: 'text', text: message.content }] : []), ...message.images.map(image => ({ type: 'image', image })) ],
    } : { role: message.role, content: message.content });
    setMessages([...next, { role: 'assistant', content: '' }]);
    setInput(''); setImages([]); setLoading(true); setError('');
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages }),
        signal: AbortSignal.timeout(55000),
        cache: 'no-store',
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `เชื่อมต่อ AI ไม่สำเร็จ (HTTP ${response.status})`);
      }
      if (!response.body) throw new Error('ไม่ได้รับข้อมูลตอบกลับจาก AI');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = '';
      let lastPaint = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const now = Date.now();
        if (now - lastPaint >= 45) {
          setMessages([...next, { role: 'assistant', content: answer }]);
          lastPaint = now;
        }
      }
      answer += decoder.decode();
      setMessages([...next, { role: 'assistant', content: answer || 'AI ไม่ได้ส่งข้อความกลับมา กรุณาลองอีกครั้ง' }]);
    } catch (err) {
      const message = err instanceof Error && err.name === 'TimeoutError'
        ? 'AI ใช้เวลานานเกิน 55 วินาที ระบบหยุดรอแล้ว กรุณาลองใหม่อีกครั้ง'
        : err instanceof Error && err.name === 'AbortError'
          ? 'การเชื่อมต่อถูกยกเลิก กรุณาลองใหม่'
          : err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ AI';
      setError(message);
      setInput(text);
      setImages(attachedImages);
      setMessages(next);
    } finally {
      setLoading(false);
    }
  }

  async function buildWebsite(event: FormEvent) {
    event.preventDefault();
    const prompt = buildPrompt.trim();
    if (!prompt || building) return;
    setBuilding(true); setBuildError('');
    try {
      const response = await fetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, existingHtml: html }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'สร้างเว็บไซต์ไม่สำเร็จ');
      if (typeof data.html !== 'string' || !data.html.trim()) throw new Error('AI ไม่ได้ส่งโค้ดเว็บไซต์กลับมา');
      setHtml(data.html); setShowCode(false); setPublishedUrl(''); setPublishError(''); setPublishStatus('');
    } catch (err) { setBuildError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด'); }
    finally { setBuilding(false); }
  }

  async function publishWebsite() {
    if (!html || publishing) return;
    if (!publishKey.trim()) {
      setPublishError('กรอกรหัสเผยแพร่ที่ตั้งไว้ใน Vercel ก่อน');
      return;
    }
    setPublishing(true); setPublishError(''); setPublishedUrl('');
    try {
      const response = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-nxgai-publish-key': publishKey },
        body: JSON.stringify({ html }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'เผยแพร่เว็บไซต์ไม่สำเร็จ');
      if (typeof data.url !== 'string' || !data.url.startsWith('https://')) throw new Error('Vercel ยังไม่ได้ส่งลิงก์เว็บไซต์กลับมา');
      setPublishedUrl(data.url); setPublishStatus(typeof data.status === 'string' ? data.status : 'QUEUED');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดขณะโฮสต์เว็บไซต์');
    } finally {
      setPublishing(false);
    }
  }

  function downloadHtml() {
    if (!html) return;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'nxgai-website.html'; link.click(); URL.revokeObjectURL(url);
  }

  return (
    <main className="shell">
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="ปิดเมนู" onClick={() => { setSidebarOpen(false); setSidebarCollapsed(false); }} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="sidebar-head"><a className="brand" href="/" aria-label="nxgai home"><span className="brand-mark"><Bot size={19} /></span><span>nxgai</span></a><button className="sidebar-search-button" aria-label="ค้นหาแชท" onClick={() => document.getElementById('chat-history-search')?.focus()}><Search size={19} /></button></div>
        <button className="new-chat" onClick={newChat}><SquarePen size={18} /><span>แชตใหม่</span></button>
        <nav className="sidebar-nav" aria-label="เมนูหลัก">
          <button className="nav-item" onClick={() => { imageInputRef.current?.click(); setSidebarOpen(false); }}><ImagePlus size={19} /> รูปภาพ</button>
          <button className="nav-item" onClick={() => { setMode('chat'); setChatSearch(''); setSidebarOpen(false); }}><Library size={19} /> ไลบรารี</button>
          <a className="nav-item" href="/diagnostics"><SlidersHorizontal size={19} /> ปรับแต่งและตรวจสอบ</a>
          <button className={mode === 'build' ? 'nav-item active' : 'nav-item'} onClick={() => { setMode('build'); setSidebarOpen(false); }}><Folder size={19} /> โปรเจกต์</button>
          <a className="nav-item" href="/hosting"><Activity size={19} /> Remote / Hosting</a>
          <a className="nav-item" href="/backup"><Library size={19} /> สำรองและกู้คืน</a>
          <button className={mode === 'plugins' ? 'nav-item active' : 'nav-item'} onClick={() => { setMode('plugins'); setSidebarOpen(false); }}><Compass size={19} /> สำรวจ MCP</button>
        </nav>
        <div className="chat-history">
          <div className="chat-history-heading"><span>แชทล่าสุด</span><span>{chatSessions.length}</span></div>
          <div className="chat-history-search"><Search size={15} /><input id="chat-history-search" value={chatSearch} onChange={event => setChatSearch(event.target.value)} placeholder="ค้นหาแชท..." /></div>
          <div className="chat-history-list">
            {chatSessions.filter(session => session.title.toLowerCase().includes(chatSearch.toLowerCase())).map(session => <div className={activeChatId === session.id ? 'history-row history-active' : 'history-row'} key={session.id}><button className="history-open" onClick={() => openChat(session)} title={session.title}>{session.title}</button><button className="history-delete" aria-label={'ลบแชท ' + session.title} onClick={() => deleteChat(session.id)}><X size={14} /></button></div>)}
            {chatSessions.length === 0 && <p className="history-empty">แชทที่คุยจะปรากฏตรงนี้</p>}
            {chatSessions.length > 0 && chatSessions.every(session => !session.title.toLowerCase().includes(chatSearch.toLowerCase())) && <p className="history-empty">ไม่พบแชทที่ค้นหา</p>}
          </div>
        </div>
        <div className="sidebar-bottom"><span className="status-dot" /> nxgai workspace</div>
      </aside>

      <section className="workspace">
        <header className="topbar"><button className={`icon-button top-icon ${sidebarOpen || sidebarCollapsed ? 'menu-active' : ''}`} aria-label="สลับเมนูด้านข้าง" onClick={() => { setSidebarOpen(current => !current); setSidebarCollapsed(current => !current); }}><Menu size={22} /></button><div className="mobile-brand"><span className="brand-mark"><Bot size={17} /></span> nxgai</div><div className="top-actions"><button className="icon-button top-icon" aria-label="เริ่มแชตใหม่" title="แชตใหม่" onClick={newChat}><SquarePen size={21} /></button><div className="more-wrap"><button className="icon-button top-icon" aria-label="เมนูเพิ่มเติม" onClick={() => setMoreOpen(!moreOpen)}><MoreVertical size={21} /></button>{moreOpen && <div className="more-menu"><button onClick={newChat}><SquarePen size={16} /> แชตใหม่</button><button onClick={() => { setMode("build"); setMoreOpen(false); }}><Code2 size={16} /> สร้างเว็บไซต์</button><button onClick={() => { setMode("plugins"); setMoreOpen(false); }}><Settings2 size={16} /> ปลั๊กอิน MCP</button><a href="/hosting"><Settings2 size={16} /> Hosting</a></div>}</div></div></header>

        {mode === 'build' ? (
          <div className="builder">
            <section className="builder-main">
              <div className="builder-heading"><p className="eyebrow">DESIGN · BUILD · CREATE</p><h1>เปลี่ยนไอเดียให้เป็น<br /><span>เว็บไซต์จริง</span></h1><p>บอก nxgai ว่าต้องการเว็บไซต์แบบไหน แล้ว AI จะเขียนหน้าเว็บให้พร้อมดูตัวอย่างได้ทันที</p></div>
              <form className="build-composer" onSubmit={buildWebsite}>
                <label htmlFor="build-prompt">อธิบายเว็บไซต์ที่ต้องการสร้าง</label>
                <textarea id="build-prompt" value={buildPrompt} onChange={e => setBuildPrompt(e.target.value)} placeholder="เช่น สร้างเว็บไซต์พอร์ตโฟลิโอสีดำขาว มีหน้าแนะนำตัว ผลงาน และช่องทางติดต่อ..." rows={5} disabled={building} />
                <div className="build-actions"><span>HTML · CSS · JavaScript</span><button className="build-button" type="submit" disabled={!buildPrompt.trim() || building}>{building ? <><span className="spinner" /> กำลังสร้าง...</> : <>สร้างเว็บไซต์ <ExternalLink size={14} /></>}</button></div>
              </form>
              {buildError && <div className="error-message">{buildError}</div>}
              <div className="prompt-examples"><span>ลองเริ่มจาก</span>{['เว็บไซต์ร้านค้าออนไลน์', 'เว็บแนะนำแอปพลิเคชัน', 'หน้า Landing Page สไตล์มินิมอล'].map(item => <button key={item} onClick={() => setBuildPrompt(item)}>{item}</button>)}</div>
              <div className="builder-footnote">ระบบจะสร้างโค้ดหน้าเว็บและแสดงผลในพื้นที่ Preview แยกจากเว็บไซต์หลัก</div>
            </section>
            <section className="preview-panel">
              <div className="preview-toolbar"><div className="window-dots"><i /><i /><i /></div><span>LIVE PREVIEW</span><div className="preview-tools"><button onClick={() => setShowCode(!showCode)} disabled={!html}>{showCode ? 'ดูหน้าเว็บ' : 'ดูโค้ด'}</button><button onClick={downloadHtml} disabled={!html}>ดาวน์โหลด</button><button className="publish-button" onClick={publishWebsite} disabled={!html || publishing}>{publishing ? 'กำลังโฮสต์...' : 'โฮสต์เว็บไซต์'}</button></div></div>
              {html ? (showCode ? <pre className="code-view">{html}</pre> : <iframe className="preview-frame" title="ตัวอย่างเว็บไซต์ที่สร้างด้วย nxgai" sandbox="allow-scripts" srcDoc={html} />) : <div className="preview-empty"><div className="preview-icon"><Code2 size={24} /></div><strong>พื้นที่แสดงตัวอย่างเว็บไซต์</strong><p>เมื่อ AI สร้างเว็บไซต์เสร็จ ผลลัพธ์จะแสดงที่นี่</p><span>YOUR PREVIEW WILL APPEAR HERE</span></div>}
            </section>
              <section className="publish-panel">
                <div><strong>เผยแพร่เว็บไซต์ขึ้นออนไลน์</strong><p>ใส่รหัสเผยแพร่ที่ตั้งไว้ใน Vercel แล้วกด “โฮสต์เว็บไซต์” เพื่อรับลิงก์จริง</p></div>
                <input type="password" value={publishKey} onChange={e => setPublishKey(e.target.value)} placeholder="รหัสเผยแพร่ (NXGAI_PUBLISH_KEY)" autoComplete="off" />
                {publishError && <div className="error-message">{publishError}</div>}
                {publishedUrl && <div className="publish-success"><span>{publishStatus === 'READY' ? 'เว็บไซต์พร้อมใช้งานแล้ว' : `ส่งคำขอแล้ว · สถานะ ${publishStatus} — ลิงก์อาจใช้เวลาสักครู่`}</span><a href={publishedUrl} target="_blank" rel="noreferrer">{publishedUrl}</a><button onClick={() => navigator.clipboard.writeText(publishedUrl)}>คัดลอกลิงก์</button></div>}
              </section>
            </div>
        ) : mode === 'plugins' ? (
          <div className="plugins-page">
            <section className="plugins-heading"><p className="eyebrow">EXTENSIONS · MCP</p><h1>ปลั๊กอิน <span>MCP</span></h1><p>เพิ่มชื่อปลั๊กอินและลิงก์ MCP เพื่อจัดเก็บรายการไว้ใน NXGAI</p></section>
            <form className="plugin-form" onSubmit={addPlugin}>
              <label htmlFor="plugin-name">ชื่อปลั๊กอิน</label><input id="plugin-name" value={pluginName} onChange={e => setPluginName(e.target.value)} placeholder="เช่น My MCP Server" maxLength={60} />
              <label htmlFor="plugin-url">MCP link (HTTPS)</label><input id="plugin-url" type="url" inputMode="url" value={pluginUrl} onChange={e => setPluginUrl(e.target.value)} placeholder="https://example.com/mcp" />
              {pluginError && <p className="plugin-error">{pluginError}</p>}
              <button className="plugin-save" type="submit" disabled={!pluginName.trim() || !pluginUrl.trim()}><Plus size={17} /> เพิ่มปลั๊กอิน</button>
            </form>
            <section className="plugin-list"><div className="plugin-list-head"><h2>ปลั๊กอินของฉัน</h2><span>{plugins.length} รายการ</span></div>
              {plugins.length === 0 ? <div className="plugin-empty"><Settings2 size={25} /><strong>ยังไม่มีปลั๊กอิน</strong><p>เพิ่มชื่อและ MCP link เพื่อเริ่มจัดรายการ</p></div> : plugins.map(plugin => <article className="plugin-card" key={plugin.id}><div className="plugin-card-icon"><Settings2 size={20} /></div><div className="plugin-card-info"><strong>{plugin.name}</strong><a href={plugin.url} target="_blank" rel="noreferrer">{plugin.url}</a><span>บันทึกไว้ในอุปกรณ์ · ยังไม่ได้เชื่อมต่อ MCP</span></div><button type="button" className="plugin-remove" onClick={() => removePlugin(plugin.id)} aria-label={`ลบ ${plugin.name}`}>ลบ</button></article>)}
            </section>
            <p className="plugin-note">ขณะนี้ระบบจัดเก็บชื่อและลิงก์ไว้ในอุปกรณ์นี้เท่านั้น ยังไม่ได้เรียกใช้ MCP server หรือส่งข้อมูลไปยังปลายทาง</p>
          </div>
        ) : (
          <>
            <div className="conversation">
              {messages.length === 0 ? <div className="welcome"><div className="welcome-symbol"><Bot size={27} /></div><p className="eyebrow">YOUR AI SPACE</p><h1>คุยและสร้างสรรค์<br /><span>ไปกับ nxgai</span></h1><p className="welcome-copy">ถามเรื่องการเขียนโปรแกรม ออกแบบเว็บไซต์ หรือวางแผนโปรเจกต์ได้ที่นี่</p><div className="suggestions">{['ช่วยอธิบาย Next.js ให้เข้าใจง่าย', 'ช่วยวางโครงสร้างเว็บไซต์', 'ช่วยตรวจสอบโค้ดและหาข้อผิดพลาด'].map(item => <button key={item} onClick={() => setInput(item)}>{item}<ExternalLink size={14} /></button>)}</div></div> : <div className="messages">{messages.map((message, index) => <article className={message.role === 'user' ? 'message user-message' : 'message assistant-message'} key={index}><div className="avatar">{message.role === 'user' ? 'คุณ' : <Bot size={17} />}</div><div className="message-content">{message.images?.length ? <div className="message-images">{message.images.map((src, imageIndex) => <img key={imageIndex} src={src} alt={"ภาพแนบ " + (imageIndex + 1)} />)}</div> : null}{message.content || (loading ? <span className="typing"><i /><i /><i /></span> : '')}</div></article>)}{error && <div className="error-message">{error}</div>}<div ref={bottomRef} /></div>}
            </div>
            <div className="composer-wrap"><input ref={imageInputRef} className="hidden-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={e => { void addImages(e.target.files); }} /><div className="tools-wrap">{toolsOpen && <div className="tools-menu"><button onClick={() => { imageInputRef.current?.click(); setToolsOpen(false); }}><ImagePlus size={17} /> อัปโหลดภาพ</button><button onClick={() => { setMode("build"); setToolsOpen(false); }}><Code2 size={17} /> สร้างเว็บไซต์</button><a href="/hosting"><Settings2 size={17} /> เปิด Hosting</a></div>}</div>{images.length > 0 && <div className="attachment-strip">{images.map((src, index) => <div className="attachment-preview" key={index}><img src={src} alt={"ภาพที่เลือก " + (index + 1)} /><button type="button" aria-label="นำภาพออก" onClick={() => setImages(current => current.filter((_, i) => i !== index))}><X size={14} /></button></div>)}</div>}<form className="composer" onSubmit={sendMessage}><button type="button" className="composer-plus" aria-label="เครื่องมือเพิ่มเติม" onClick={() => setToolsOpen(!toolsOpen)}><Plus size={22} /></button><textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMessage(e as unknown as FormEvent); } }} placeholder="ส่งข้อความถึง nxgai..." rows={1} disabled={loading} /><button className="send-button" type="submit" disabled={(!input.trim() && images.length === 0) || loading} aria-label="ส่งข้อความ">{loading ? <span className="spinner" /> : <ArrowUp size={21} />}</button></form><p className="disclaimer">nxgai อาจตอบผิดพลาดได้ โปรดตรวจสอบข้อมูลสำคัญอีกครั้ง</p></div>
          </>
        )}
      </section>
    </main>
  );
}
