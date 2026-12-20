// Google Drive keeps the files; Filmelo only keeps their addresses. These read what Drive shows to anyone with the link, so no key is needed.
const ID = /^[\w-]{20,80}$/;
const idFrom = (link) => { const s = String(link || '').trim(), m = s.match(/(?:folders\/|\/d\/|[?&]id=)([\w-]{20,80})/); return m ? m[1] : ID.test(s) ? s : null; };
const ask = (url, opts) => fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0' }, ...opts });
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();

const TYPES = [['video', /\.(mp4|mov|webm|m4v|avi|mkv)$/i], ['image', /\.(png|jpe?g|webp|gif|svg|heic)$/i], ['pdf', /\.pdf$/i], ['sheet', /\.(xlsx?|csv|ods)$/i], ['slides', /\.(pptx?|odp)$/i], ['doc', /\.(docx?|odt|rtf)$/i], ['text', /\.(md|txt)$/i], ['audio', /\.(mp3|wav|m4a|ogg)$/i]];
const kindOf = (name, link = '') => TYPES.find(([, r]) => r.test(name))?.[0] || (/\/document\//.test(link) ? 'doc' : /\/spreadsheets\//.test(link) ? 'sheet' : /\/presentation\//.test(link) ? 'slides' : 'other');
// Working files and chat backups never go in front of a client by themselves
const forClient = (name, kind) => kind !== 'other' && kind !== 'text' && !/^chat\.|^\./i.test(name) && !/\.csv$/i.test(name);

const parse = (html) => ({ title: plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || ''), items: html.split(/class="flip-entry"/).slice(1).map(x => {
  const link = plain(x.match(/<a[^>]+href="([^"]+)"/i)?.[1] || ''), id = idFrom(link), name = plain(x.match(/class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '');
  return id && name ? { id, name, folder: /\/folders\//.test(link), kind: kindOf(name, link) } : null;
}).filter(Boolean) });
// null when the folder isn't open to anyone with the link
const folder = async (id) => {
  if (!ID.test(id)) return null;
  const r = await ask(`https://drive.google.com/embeddedfolderview?id=${id}#list`).catch(() => null);
  if (!r?.ok || new URL(r.url).hostname !== 'drive.google.com') return null;
  const html = await r.text(); return /flip-entr/.test(html) ? parse(html) : null;
};
// true: anyone with the link can see it. false: still private. null: Drive didn't answer.
const isOpen = async (id) => { const r = await ask(`https://drive.google.com/file/d/${id}/view`, { redirect: 'manual' }).catch(() => null); return !r || r.status >= 500 || r.status === 429 ? null : r.status === 200; };
const text = async (id) => {
  const r = await ask(`https://drive.google.com/uc?export=download&id=${id}`).catch(() => null);
  if (!r?.ok || !/(^|\.)(google|googleusercontent)\.com$/.test(new URL(r.url).hostname) || /text\/html/.test(r.headers.get('content-type') || '')) return null;
  return (await r.text()).slice(0, 400000);
};
module.exports = { ID, idFrom, kindOf, forClient, parse, folder, isOpen, text };
