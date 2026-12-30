'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';

type Message = { role: 'user' | 'assistant'; content: string };

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages, loading]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextMessages: Message[] = [...messages, { role: 'user', content: text }];
    setMessages([...nextMessages, { role: 'assistant', content: '' }]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'ไม่สามารถเชื่อมต่อระบบ AI ได้');
      }
      if (!response.body) throw new Error('ไม่ได้รับข้อมูลตอบกลับจากระบบ');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...nextMessages, { role: 'assistant', content: answer }]);
      }
      answer += decoder.decode();
      setMessages([...nextMessages, { role: 'assistant', content: answer || 'ระบบไม่ได้ส่งข้อความกลับมา' }]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด';
      setError(message);
      setMessages(nextMessages);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="nxgai home"><span className="brand-mark"><img className="star-logo" src="https://foni.papik.pro/uploads/posts/2024-09/foni-papik-pro-2jzj-p-kartinki-pyatikonechnaya-zvezda-na-prozrac-7.png" alt="โลโก้ดาว nxgai" /></span><span>nxgai</span></a>
        <button className="new-chat" onClick={() => { setMessages([]); setError(''); }}>＋ <span>เริ่มแชตใหม่</span></button>
        <div className="side-note">พื้นที่สนทนาของคุณ</div>
        <div className="sidebar-bottom"><span className="status-dot" /> พร้อมใช้งานเมื่อเชื่อมต่อ AI</div>
      </aside>

      <section className="workspace">
        <header className="topbar"><div className="mobile-brand"><span className="brand-mark"><img className="star-logo" src="https://foni.papik.pro/uploads/posts/2024-09/foni-papik-pro-2jzj-p-kartinki-pyatikonechnaya-zvezda-na-prozrac-7.png" alt="โลโก้ดาว nxgai" /></span> nxgai</div><span className="model-label">AI CHAT</span></header>
        <div className="conversation">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-symbol"><img className="star-logo" src="https://foni.papik.pro/uploads/posts/2024-09/foni-papik-pro-2jzj-p-kartinki-pyatikonechnaya-zvezda-na-prozrac-7.png" alt="โลโก้ดาว nxgai" /></div>
              <p className="eyebrow">YOUR AI SPACE</p>
              <h1>เริ่มต้นความคิด<br /><span>ไปกับ nxgai</span></h1>
              <p className="welcome-copy">ถามสิ่งที่สงสัย วางแผน หรือสร้างสรรค์ไอเดียใหม่ ๆ ได้ที่นี่</p>
              <div className="suggestions">
                {['ช่วยอธิบายเรื่องที่ฉันสงสัย', 'ช่วยคิดไอเดียโปรเจกต์ใหม่', 'ช่วยเขียนและปรับปรุงข้อความ'].map((item) => (
                  <button key={item} onClick={() => setInput(item)}>{item}<span>↗</span></button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((message, index) => (
                <article className={message.role === 'user' ? 'message user-message' : 'message assistant-message'} key={index}>
                  <div className="avatar">{message.role === 'user' ? 'คุณ' : <img className="star-logo" src="https://foni.papik.pro/uploads/posts/2024-09/foni-papik-pro-2jzj-p-kartinki-pyatikonechnaya-zvezda-na-prozrac-7.png" alt="โลโก้ดาว nxgai" />}</div>
                  <div className="message-content">{message.content || (loading ? <span className="typing"><i /><i /><i /></span> : '')}</div>
                </article>
              ))}
              {error && <div className="error-message">{error}</div>}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
        <div className="composer-wrap">
          {error && messages.length === 0 && <div className="error-message">{error}</div>}
          <form className="composer" onSubmit={sendMessage}>
            <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMessage(e as unknown as FormEvent); } }} placeholder="ส่งข้อความถึง nxgai..." rows={1} disabled={loading} />
            <button className="send-button" type="submit" disabled={!input.trim() || loading} aria-label="ส่งข้อความ">{loading ? <span className="spinner" /> : '↑'}</button>
          </form>
          <p className="disclaimer">nxgai อาจตอบผิดพลาดได้ โปรดตรวจสอบข้อมูลสำคัญอีกครั้ง</p>
        </div>
      </section>
    </main>
  );
}
