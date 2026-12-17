import React, { useState, useEffect, useRef } from 'react';
import Ic from './components/Icon.jsx';
import { Badge, Mark } from './components/Badge.jsx';
import Msg from './components/Msg.jsx';
import { BYID, CATALOG, DEFAULT_BASE, EXAMPLES, STAGES, dn, idOf, uid, verOf } from './lib/catalog.js';
import { interpret, pickText, reportRows, scanItems, stageOf } from './lib/interpret.js';
import { ApiCall } from './http/ApiCall.js';
import './App.css'
import Logo from './assets/svg/setup-agent-logo-animated.svg'
export default function App() {
  const [chats, setChats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lsa-chats-api') || '[]').map(c => ({
        ...c,
        messages: c.messages.map(m => (m.kind === 'progress' && !m.done ? { ...m, done: true, failed: true } : m)),
      }));
    } catch (e) { return []; }
  });

  console.log({
    chats
  })
  const [activeId, setActiveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [sel, setSel] = useState([]);
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState(() => { try { return localStorage.getItem('lsa-base') || DEFAULT_BASE; } catch (e) { return DEFAULT_BASE; } });
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('lsa-theme3') || 'light'; } catch (e) { return 'light'; } });
  const endRef = useRef(null), taRef = useRef(null), chatsRef = useRef(chats), baseRef = useRef(base);
  chatsRef.current = chats; baseRef.current = base;

  const active = chats.find(c => c.id === activeId);
  const msgs = active ? active.messages : [];
  const last = msgs[msgs.length - 1];
  const waiting = !!(last && last.kind === 'approval' && last.status === 'pending');
  const stage = stageOf(msgs);
  const res = (active && active.result) || null;

  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('lsa-theme3', theme); } catch (e) { } }, [theme]);
  useEffect(() => { try { localStorage.setItem('lsa-chats-api', JSON.stringify(chats)); } catch (e) { } }, [chats]);
  useEffect(() => { try { localStorage.setItem('lsa-base', base); } catch (e) { } }, [base]);
  useEffect(() => { endRef.current && endRef.current.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs.length, busy]);
  useEffect(() => { const t = taRef.current; if (t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; } }, [input]);

  const patch = (cid, fn) => setChats(cs => cs.map(c => (c.id === cid ? fn(c) : c)));
  const add = (cid, m) => { const id = uid(); patch(cid, c => ({ ...c, messages: [...c.messages, { id, ...m }] })); return id; };
  const upd = (cid, mid, p) => patch(cid, c => ({ ...c, messages: c.messages.map(m => (m.id === mid ? { ...m, ...p } : m)) }));
  const say = (cid, text) => add(cid, { role: 'agent', kind: 'text', text });
  const getChat = cid => chatsRef.current.find(c => c.id === cid) || {};
  const apiCall = (method, path, body) =>
    ApiCall(baseRef.current.replace(/\/+$/, '') + path, method, body);



  function fail(cid, e, action) {
    const text = e.message === 'NETWORK'
      ? 'Cannot reach the API at ' + baseRef.current + '. Check that the server is running and that it allows requests from this page (CORS).'
      : e.message;
    add(cid, { role: 'agent', kind: 'error', text, action });
  }

  function handle(cid, json, first) {
    const it = interpret(json);
    const conversationResponse = typeof it.r.conversation_response === 'string'
      ? it.r.conversation_response.trim()
      : '';
    patch(cid, c => ({ ...c, result: it.r }));
    if (first) add(cid, { role: 'agent', kind: 'scan', items: scanItems(it.r, it.requested), all: !it.requested.length });
    if (conversationResponse) say(cid, conversationResponse);
    if (it.needs) {
      add(cid, { role: 'agent', kind: 'approval', sw: idOf(it.sw), pkg: it.sw ? dn(it.sw) : 'the requested software', question: it.question, status: 'pending' });
      return;
    }
    const rows = reportRows(it);
    console.log({
      cid
    })
    if (rows.length) add(cid, { role: 'agent', kind: 'report', rows });
    else if (!conversationResponse) say(cid, first
      ? 'No installable software was identified in that request. Try naming tools such as Python, Node.js or Git.'
      : 'The agent finished without installing anything.');
  }

  async function runTurn(cid, text) {
    setBusy(true);
    try {
      let tid = getChat(cid).thread_id;
      if (!tid) {
        const j = await apiCall('POST', '/api/conversation', { title: 'New Conversation' });
        tid = (j.data || j).thread_id;
        patch(cid, c => ({ ...c, thread_id: tid, server: j.data || null }));
      }
      handle(cid, await apiCall('POST', '/api/agent/run/', { thread_id: tid, message: text }), true);
    } catch (e) { fail(cid, e, { type: 'run', text }); }
    finally { setBusy(false); }
  }

  async function answer(cid, mid, yes) {
    if (busy) return;
    setBusy(true);
    const m = getChat(cid).messages.find(x => x.id === mid) || {};
    upd(cid, mid, { status: yes ? 'approved' : 'skipped' });
    const pid = yes ? add(cid, { role: 'agent', kind: 'progress', sw: m.sw, pkg: m.pkg, done: false }) : null;
    try {
      const j = await apiCall('POST', '/api/user/approval/', { thread_id: getChat(cid).thread_id, answer: yes ? 'yes' : 'no' });
      if (pid) upd(cid, pid, { done: true });
      handle(cid, j, false);
    } catch (e) {
      if (pid) upd(cid, pid, { done: true, failed: true });
      upd(cid, mid, { status: 'pending' });
      fail(cid, e, null);
    } finally { setBusy(false); }
  }

  function send(text) {
    text = (text || input).trim();
    if (!text || busy || waiting) return;
    setInput(''); setSel([]);
    let cid = activeId;
    if (!cid) {
      cid = uid();
      const id = cid;
      setChats(cs => [{ id, title: text.slice(0, 44), ts: Date.now(), thread_id: null, messages: [] }, ...cs]);
      setActiveId(id);
    }
    add(cid, { role: 'user', kind: 'text', text });
    runTurn(cid, text);
  }

  function openChat(id) {
    setActiveId(id); setOpen(false);
    const c = chats.find(x => x.id === id);
    if (c && c.thread_id) apiCall('GET', '/api/conversation/get/' + c.thread_id).then(j => patch(id, x => ({ ...x, server: j.data }))).catch(() => { });
  }
  const newChat = () => { setActiveId(null); setSel([]); setInput(''); setOpen(false); };
  const del = (id, e) => { e.stopPropagation(); setChats(cs => cs.filter(c => c.id !== id)); if (activeId === id) setActiveId(null); };
  const toggle = id => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const startSelected = () => {
    const n = sel.map(i => BYID[i].name);
    send('I want to install ' + (n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.slice(-1) : n[0]));
  };
  const retry = a => { if (a && a.type === 'run' && !busy) runTurn(activeId, a.text); };
  const disk = res && res.disk;

  return (
    <div className="app">
      <div className={'ov' + (open ? ' open' : '')} onClick={() => setOpen(false)} />
      <aside className={'side' + (open ? ' open' : '')}>

        <div className="brand" style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5
        }}>
          <img src={Logo} alt='error' style={{
            height: 30
          }} />
          <p>Setup Agent</p>
        </div>
        {/* <button className="btn pri" onClick={newChat}><Ic n="plus" />New setup</button> */}
        <button className="glow-btn" onClick={newChat}><Ic n="plus" />New setup</button>
        <div className="lbl">History</div>
        <div className="hist">
          {!chats.length && <div className="none">No setups yet.</div>}
          {chats.map(c => (
            <div key={c.id} tabIndex={0} className={'hi' + (c.id === activeId ? ' on' : '')} onClick={() => openChat(c.id)} onKeyDown={e => e.key === 'Enter' && openChat(c.id)}>
              <div className="tx">
                <div className="t">{c.title}</div>
                <small>{new Date(c.ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small>
              </div>
              <button className="x" aria-label="Delete chat" onClick={e => del(c.id, e)}><Ic n="x" s={14} /></button>
            </div>
          ))}
        </div>
      </aside>

      <main className="main">
        <div className="top">
          <button className="ib menu" onClick={() => setOpen(true)} aria-label="Open history"><Ic n="menu" s={18} /></button>
          <div className="ttl">
            <h1>{active ? active.title : 'New setup'}</h1>
          </div>
          <span className={'status' + (busy ? ' on' : '')}><i />{busy ? 'Working' : waiting ? 'Waiting for approval' : 'Idle'}</span>
          <button className="ib" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Switch theme"><Ic n={theme === 'dark' ? 'sun' : 'moon'} s={17} /></button>
        </div>

        {stage >= 0 && (
          <div className="crumbs" aria-label="Progress">
            {STAGES.map((s, i) => (
              <React.Fragment key={s}>
                {i > 0 && <em>/</em>}
                <span className={stage > i ? 'done' : stage === i ? 'now' : ''}>{stage > i && <Ic n="check" s={12} />}{s}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        <div className="msgs"><div className="col">
          {!active && (
            <div className="hero">
              <h2>What do you want to install?</h2>
              <p>Select the software you need, or describe it in the box below. The agent checks this laptop first and asks before installing anything.</p>
              <div className="card sw">
                <div className="hd"><span /><span>Software</span><span>Type</span></div>
                {CATALOG.map(c => (
                  <button key={c.id} className={'it' + (sel.includes(c.id) ? ' sel' : '')} onClick={() => toggle(c.id)} aria-pressed={sel.includes(c.id)}>
                    <span className="cb"><Ic n="check" s={12} /></span>
                    <span className="nm"><Badge id={c.id} /><span>{c.name}</span></span>
                    <span className="meta">{c.desc}</span>
                  </button>
                ))}
                <div className="ft">
                  <span className="sp">{sel.length ? sel.length + ' selected' : 'None selected'}</span>
                  <button className="btn pri" disabled={!sel.length || busy} onClick={startSelected}>Start setup</button>
                </div>
              </div>
              <div className="ex">Or try an example:<div>{EXAMPLES.map(s => <button key={s} onClick={() => send(s)}>{s}</button>)}</div></div>
            </div>
          )}
          <div className="feed">
            {
              console.log({
                msgs
              })
            }
            {msgs.map(m => <Msg key={m.id} m={m} busy={busy} answer={a => answer(activeId, m.id, a)} retry={() => retry(m.action)} />)}
            {busy && !(last && last.kind === 'progress') && (
              <div className="ag"><Mark /><div className="a"><p className="sm" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="spin" />Working…</p></div></div>
            )}
          </div>
          <div ref={endRef} />
        </div></div>

        <div className="comp"><div className="col">
          <div className="box">
            <textarea ref={taRef} rows={1} value={input} disabled={busy || waiting} aria-label="Describe what to install"
              placeholder={waiting ? 'Respond to the approval request above' : busy ? 'Agent is working…' : 'e.g. I want to install Python and Git'}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button className="btn pri send" disabled={busy || waiting || !input.trim()} onClick={() => send()} aria-label="Send"><Ic n="send" s={18} /></button>
          </div>
          <div className="fine">Nothing is installed without your approval.</div>
        </div></div>
      </main>

      <aside className="panel">
        <div className="card pc">
          <h3 className="pt">Disk space</h3>
          {disk ? <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 500 }}>
              <span>{disk.free_gb} GB free</span>
              <span className={'tag ' + (disk.disk_space_ok ? 'ok' : 'bad')}>{disk.disk_space_ok ? 'Enough space' : 'Low space'}</span>
            </div>

            {/* disk_space_ok: true
            free_gb: 14.64
            total_gb: 87.89
            used_gb: 73.25 */}
            <div className="bar">
  <i
    style={{
      width: `${Math.min(
        100,
        (disk.used_gb / disk.total_gb) * 100
      )}%`,
      background:
        (disk.total_gb - disk.used_gb) < 15
          ? "red"
          : "green",
    }}
  />
  {
    console.log('disk.total_gb - disk.free_gb',disk.total_gb - disk.free_gb)
  }
</div>
            <div className="sm">{disk.used_gb} GB used of {disk.total_gb} GB</div>
          </> : <div className="empty">Appears after the first scan.</div>}
        </div>

        <div className="card pc">
          <h3 className="pt">Detected software</h3>
          {CATALOG.map(c => {
            const x = res && res[c.rk];
            return (
              <div className="q" key={c.id}>
                <Badge id={c.id} /><span className="n">{c.name}</span>
                {x
                  ? <span className={'tag ' + (x.installed ? 'ok' : 'warn')}>{x.installed ? (verOf(x.version) ? 'v' + verOf(x.version) : 'Installed') : 'Missing'}</span>
                  : <span className="tag n">Not scanned</span>}
              </div>
            );
          })}
        </div>

        {/* <div className="card pc">
          <h3 className="pt">API activity</h3>
          {!calls.length && <div className="empty">Requests to your backend are listed here.</div>}
          {calls.map(c => (
            <div className="call" key={c.id} onClick={() => setOpenCall(openCall === c.id ? null : c.id)}>
              <div className="l">
                <span style={{ fontWeight: 600 }}>{c.method}</span><span>{c.path}</span>
                <span className={'tag ' + (c.status === 200 || c.status === 201 ? 'ok' : 'bad')}>{c.status}</span>
              </div>
              {openCall === c.id && (
                <div onClick={e => e.stopPropagation()}>
                  {c.req && <pre className="js">{'Request\n' + JSON.stringify(c.req, null, 2)}</pre>}
                  <pre className="js">{'Response\n' + (typeof c.res === 'string' ? c.res : JSON.stringify(c.res, null, 2))}</pre>
                </div>
              )}
            </div>
          ))}
        </div> */}
      </aside>
    </div>
  );
}
