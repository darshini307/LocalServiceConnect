import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Search, User } from 'lucide-react';

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function Chat({ user, socket }) {
  const token = useMemo(() => localStorage.getItem('token'), []);
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null); // { other_id, other_name, ... }
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [loadingConvos, setLoadingConvos] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const messagesEndRef = useRef(null);

  const filteredConvos = useMemo(() => {
    if (!search) return conversations;
    const q = search.toLowerCase();
    return conversations.filter((c) => String(c.other_name || '').toLowerCase().includes(q) || String(c.other_email || '').toLowerCase().includes(q));
  }, [conversations, search]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!token) return;
    setLoadingConvos(true);
    fetch('/api/chats/conversations', { headers: { 'x-auth-token': token } })
      .then((r) => r.json())
      .then((data) => setConversations(Array.isArray(data) ? data : []))
      .catch(() => setConversations([]))
      .finally(() => setLoadingConvos(false));
  }, [token]);

  useEffect(() => {
    if (!token || !active?.other_id) return;
    setLoadingMsgs(true);
    fetch(`/api/chats/messages/${active.other_id}`, { headers: { 'x-auth-token': token } })
      .then((r) => r.json())
      .then((data) => setMessages(Array.isArray(data) ? data : []))
      .catch(() => setMessages([]))
      .finally(() => setLoadingMsgs(false));

    fetch(`/api/chats/messages/read/${active.other_id}`, { method: 'PUT', headers: { 'x-auth-token': token } }).catch(() => {});
  }, [token, active?.other_id]);

  useEffect(() => {
    if (!socket || !token) return;
    const onReceive = (data) => {
      // data can be from older mock socket code; prefer persisted message shape
      const msg = data?.message != null && data?.sender_id ? data : null;
      if (!msg) return;

      // If active conversation matches, append
      const otherId = msg.sender_id === user?.id ? msg.receiver_id : msg.sender_id;
      if (active?.other_id && Number(active.other_id) === Number(otherId)) {
        setMessages((prev) => [...prev, msg]);
      }

      // Refresh conversations list lazily
      fetch('/api/chats/conversations', { headers: { 'x-auth-token': token } })
        .then((r) => r.json())
        .then((data2) => setConversations(Array.isArray(data2) ? data2 : []))
        .catch(() => {});
    };

    socket.on('receive_message', onReceive);
    return () => socket.off('receive_message', onReceive);
  }, [socket, token, active?.other_id, user?.id]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!token || !active?.other_id) return;
    const text = newMessage.trim();
    if (!text) return;

    setNewMessage('');
    try {
      const res = await fetch('/api/chats/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
        body: JSON.stringify({ receiver_id: active.other_id, message: text })
      });
      const created = await res.json();
      if (res.ok) setMessages((prev) => [...prev, created]);
    } catch {
      // ignore
    }
  };

  if (!token) {
    return (
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h2 style={{ marginBottom: '0.5rem' }}>Chat</h2>
        <p style={{ color: 'var(--text-muted)' }}>Please log in to use chat.</p>
      </div>
    );
  }

  return (
    <div className="glass-panel" style={{ height: '80vh', display: 'grid', gridTemplateColumns: '320px 1fr', overflow: 'hidden' }}>
      {/* Left: conversations */}
      <div style={{ borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <div style={{ flex: 1, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Search size={16} style={{ opacity: 0.7 }} />
            <input
              className="input-field"
              style={{ marginBottom: 0, padding: '10px', borderRadius: '999px' }}
              placeholder="Search people..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ overflowY: 'auto', padding: '0 0.5rem 0.5rem' }}>
          {loadingConvos && <div style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>Loading...</div>}
          {!loadingConvos && filteredConvos.length === 0 && (
            <div style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>No conversations yet.</div>
          )}
          {filteredConvos.map((c) => {
            const isActive = active?.other_id === c.other_id;
            return (
              <button
                key={c.other_id}
                onClick={() => setActive(c)}
                className="btn"
                style={{
                  width: '100%',
                  justifyContent: 'flex-start',
                  padding: '0.75rem',
                  marginBottom: '0.5rem',
                  background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
                  border: `1px solid ${isActive ? 'var(--border)' : 'transparent'}`,
                  borderRadius: '12px'
                }}
              >
                <div style={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,0.08)' }}>
                  <User size={16} />
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 700 }}>{c.other_name || 'User'}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{c.last_message || ''}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: messages */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '1rem', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800 }}>{active?.other_name || 'Select a conversation'}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{active?.other_email || ''}</div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {!active && <div style={{ color: 'var(--text-muted)' }}>Pick a conversation on the left.</div>}
          {active && loadingMsgs && <div style={{ color: 'var(--text-muted)' }}>Loading messages…</div>}
          {active && !loadingMsgs && messages.map((m) => {
            const mine = Number(m.sender_id) === Number(user?.id);
            return (
              <div
                key={m.id || `${m.sender_id}-${m.created_at}-${m.message}`}
                className={`message ${mine ? 'sent' : 'received'}`}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  background: mine ? 'var(--primary)' : 'rgba(255,255,255,0.08)',
                  color: 'white',
                  padding: '10px 12px',
                  borderRadius: '14px',
                  maxWidth: '70%'
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.message}</div>
                <div style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: 4, textAlign: 'right' }}>{formatTime(m.created_at)}</div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={sendMessage} style={{ padding: '1rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '0.5rem' }}>
          <input
            className="input-field"
            style={{ marginBottom: 0, borderRadius: '999px' }}
            disabled={!active}
            placeholder={active ? 'Type a message…' : 'Select a conversation to chat'}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={!active} style={{ width: 48, height: 48, borderRadius: '50%', display: 'grid', placeItems: 'center' }}>
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
