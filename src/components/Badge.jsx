import { BYID } from '../lib/catalog.js';

export const Badge = ({ id }) => {
  const c = BYID[id];
  return <span className="badge" style={c ? { '--c': c.c } : {}}>{c ? c.tag : '?'}</span>;
};

export const Mark = () => <span className="mark" />;
