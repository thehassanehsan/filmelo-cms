// Turns a link people paste into one that plays on the page
export const driveId = (link) => /drive\.google\.com|docs\.google\.com/.test(link || '') ? (/\/d\/([\w-]{10,})/.exec(link) || /[?&]id=([\w-]{10,})/.exec(link))?.[1] || null : null;
export const toEmbedUrl = (link) => {
  if (!link) return null;
  const yt = link.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/); if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = link.match(/vimeo\.com\/(\d+)/); if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  const gd = driveId(link), key = /[?&]resourcekey=([\w-]+)/.exec(link)?.[1]; if (gd) return `https://drive.google.com/file/d/${gd}/preview${key ? `?resourcekey=${key}` : ''}`;
  if (link.includes('/embed/') || link.includes('/preview')) return link;
  return null; // other sites refuse to be embedded, so show an Open button instead
};
export const isDriveFile = (v) => { try { const u = new URL(v.trim()); return !!driveId(v) && !u.pathname.includes('/folders/'); } catch { return false; } };
