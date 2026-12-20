// Shows a plain notes file (markdown) as a readable page. Nothing in it can run.
const inline = (s) => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((x, i) => x.startsWith('**') && x.length > 4 ? <b key={i}>{x.slice(2, -2)}</b> : x.startsWith('`') && x.length > 2 ? <code key={i}>{x.slice(1, -1)}</code> : /^\[.+\]\(.+\)$/.test(x) ? <span key={i}>{x.match(/^\[([^\]]+)/)[1]}</span> : x.replace(/(^|\s)\*([^*]+)\*/g, '$1$2'));
const cells = (l) => l.replace(/^\s*\||\|\s*$/g, '').split('|').map(c => c.trim());
export const Notes = ({ text }) => {
  const lines = text.replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n').slice(0, 4000), out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i], h = l.match(/^(#{1,6})\s+(.*)/);
    if (/^\s*```/.test(l)) { const c = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) c.push(lines[i++]); i++; out.push(<pre key={i}>{c.join('\n')}</pre>); continue; }
    if (h) { const T = `h${Math.min(6, h[1].length + 1)}`; out.push(<T key={i}>{inline(h[2])}</T>); i++; continue; }
    if (/^\s*\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || '')) { const head = cells(l), rows = []; i += 2; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++])); out.push(<div key={i} className="table-wrap"><table><thead><tr>{head.map((c, n) => <th key={n}>{inline(c)}</th>)}</tr></thead><tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, m) => <td key={m}>{inline(c)}</td>)}</tr>)}</tbody></table></div>); continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) { const num = /^\s*\d/.test(l), list = []; while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) list.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+(\[[ x]\]\s*)?/i, '')); const T = num ? 'ol' : 'ul'; out.push(<T key={i}>{list.map((x, n) => <li key={n}>{inline(x)}</li>)}</T>); continue; }
    if (/^\s*>/.test(l)) { out.push(<blockquote key={i}>{inline(l.replace(/^\s*>\s?/, ''))}</blockquote>); i++; continue; }
    if (/^\s*([-*_]\s*){3,}$/.test(l) || !l.trim()) { i++; continue; }
    const p = [l]; i++; while (i < lines.length && lines[i].trim() && !/^(\s*([-*+]|\d+[.)])\s|#{1,6}\s|\s*[|>`])/.test(lines[i])) p.push(lines[i++]); out.push(<p key={i}>{inline(p.join(' '))}</p>);
  }
  return <article className="notes-page" tabIndex={0}>{out}</article>;
};
