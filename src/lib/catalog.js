export const DEFAULT_BASE = 'http://127.0.0.1:8000';

/* Software the backend can check: result keys are python, node, java, git, vscode, postman, zip */
export const CATALOG = [
  { id: 'python', name: 'Python', desc: 'Programming language', rk: 'python', c: '#3776ab', tag: 'Py' },
  { id: 'node', name: 'Node.js', desc: 'JavaScript runtime', rk: 'node', c: '#3c873a', tag: 'Js' },
  { id: 'java', name: 'Java (JDK)', desc: 'Runtime and compiler', rk: 'java', c: '#d9650a', tag: 'Jv' },
  { id: 'git', name: 'Git', desc: 'Version control', rk: 'git', c: '#e0432a', tag: 'Gt' },
  { id: 'vscode', name: 'Visual Studio Code', desc: 'Code editor', rk: 'vscode', c: '#1f7fc4', tag: 'VS' },
  { id: 'postman', name: 'Postman', desc: 'API testing tool', rk: 'postman', c: '#ea5a28', tag: 'Pm' },
  { id: '7zip', name: '7-Zip', desc: 'File archiver', rk: 'zip', c: '#4b5563', tag: '7z' },
];
export const BYID = Object.fromEntries(CATALOG.map(c => [c.id, c]));

export const EXAMPLES = [
  'I want to set up my development environment with Python, Node.js, Git, Java and VS Code',
  'I want to install Postman and 7-Zip',
];
export const STAGES = ['Understand', 'Scan', 'Approve', 'Install', 'Report'];

export const uid = () => Math.random().toString(36).slice(2, 9);

export function idOf(s) {
  if (s && typeof s === 'object') s = s.name || s.software || '';
  const t = String(s || '').toLowerCase().replace(/[^a-z0-9. ]/g, '').trim();
  if (/^(python|py)/.test(t)) return 'python';
  if (/node|npm/.test(t)) return 'node';
  if (/java|jdk/.test(t)) return 'java';
  if (/^git$/.test(t)) return 'git';
  if (/vs ?code|visual studio code|^code$/.test(t)) return 'vscode';
  if (/postman/.test(t)) return 'postman';
  if (/zip/.test(t)) return '7zip';
  return null;
}
export const dn = s =>
  (BYID[idOf(s)] || {}).name || (s && typeof s === 'object' ? (s.name || s.software || JSON.stringify(s)) : String(s));
export const verOf = v => { const m = String(v || '').match(/\d+(\.\d+)+/); return m ? m[0] : ''; };
export const arr = v => (Array.isArray(v) ? v : v ? [v] : []);
