import Ic from './Icon.jsx';
import { Badge, Mark } from './Badge.jsx';

const Wrap = ({ children, cls = '' }) => (
  <div className="ag"><Mark /><div className={'a ' + cls}>{children}</div></div>
);

export default function Msg({ m, busy, answer, retry }) {
  if (m.role === 'user') return <div className="u">{m.text}</div>;

  if (m.kind === 'text') return <Wrap><p>{m.text}</p></Wrap>;

  if (m.kind === 'error') return (
    <Wrap cls="card err">
      <div className="ch"><Ic n="warn" s={17} />Something went wrong</div>
      <p className="sm" style={{ margin: 0, color: 'var(--ink)' }}>{m.text}</p>
      {m.action && <div className="acts"><button className="btn" disabled={busy} onClick={retry}>Try again</button></div>}
    </Wrap>
  );

  if (m.kind === 'scan') {
    const miss = m.items.filter(i => !i.installed).length;
    return (
      <Wrap cls="card">
        <div className="ch">
          <span style={{ color: 'var(--ok)', display: 'grid' }}><Ic n="check" s={17} /></span>Laptop scan<span className="sp" />
          <span className="sm" style={{ fontWeight: 400 }}>{miss ? miss + ' missing' : 'All installed'}</span>
        </div>
        {m.all && <p className="sm" style={{ margin: '0 0 6px' }}>No specific software was identified, so every supported tool is shown.</p>}
        {m.items.map(i => (
          <div className="row" key={i.id}>
            <Badge id={i.id} /><span className="n">{i.name}</span>
            {i.ver && <span className="v">v{i.ver}</span>}
            <span className={'tag ' + (i.installed ? 'ok' : 'warn')}>{i.installed ? 'Installed' : 'Missing'}</span>
          </div>
        ))}
      </Wrap>
    );
  }

  if (m.kind === 'approval') return (
    <Wrap cls={'card ask' + (m.status === 'pending' ? ' pend' : '')}>
      <div className="ch" style={{ marginBottom: 0 }}>{m.sw && <Badge id={m.sw} />}Install {m.pkg}?</div>
      <p className="sm" style={{ margin: '8px 0 0' }}>
        {m.question || 'The agent needs your permission before installing this software. The installer may ask for administrator rights.'}
      </p>
      {m.status === 'pending'
        ? <div className="acts">
            <button className="btn pri" disabled={busy} onClick={() => answer(true)}>Approve install</button>
            <button className="btn" disabled={busy} onClick={() => answer(false)}>Skip</button>
          </div>
        : <p style={{ margin: '12px 0 0', fontWeight: 500, color: m.status === 'approved' ? 'var(--ok)' : 'var(--mute)' }}>
            {m.status === 'approved' ? 'Approved' : 'Skipped'}
          </p>}
    </Wrap>
  );

  if (m.kind === 'progress') return (
    <Wrap cls="card">
      <div className="ch" style={{ marginBottom: 0 }}>
        {m.sw && <Badge id={m.sw} />}
        {m.done ? (m.failed ? 'Installation interrupted: ' : 'Installation finished: ') : 'Installing '}{m.pkg}
      </div>
      <div className={'bar' + (m.done ? '' : ' ind')}><i style={m.done ? { width: m.failed ? '0%' : '100%' } : {}} /></div>
      <p className="sm" style={{ margin: 0 }}>
        {m.done
          ? (m.failed ? 'The request did not complete. You can approve again.' : 'The agent reported back. Results are below.')
          : 'Waiting for the installer to finish. This can take a few minutes.'}
      </p>
    </Wrap>
  );

  if (m.kind === 'report') {
    const n = k => m.rows.filter(r => r.outcome === k).length;
    const failed = n('Failed');
    return (
      <Wrap cls="card">
        <div className="ch" style={{ fontSize: 15 }}>
          <span style={{ color: 'var(--ok)', display: 'grid' }}><Ic n="check" s={18} /></span>Setup summary
        </div>
        <div className="sum" style={{ gridTemplateColumns: 'repeat(' + (failed ? 4 : 3) + ',1fr)' }}>
          <div><b>{n('Installed')}</b>Installed</div>
          <div><b>{n('Already installed')}</b>Already installed</div>
          <div><b>{n('Skipped by you')}</b>Skipped</div>
          {failed > 0 && <div><b style={{ color: 'var(--bad)' }}>{failed}</b>Failed</div>}
        </div>
        {m.rows.map((r, i) => (
          <div className="row" key={i}>
            <Badge id={r.id} /><span className="n">{r.name}</span>
            {r.note && <span className="v">{r.note}</span>}
            <span className={'tag ' + r.k}>{r.outcome}</span>
          </div>
        ))}
      </Wrap>
    );
  }
  return null;
}
