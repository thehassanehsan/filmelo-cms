// Card colours: readable text on any colour, and what each month starts as
export const PALETTE = ['#8B5CF6', '#1F63E9', '#22B8F0', '#12B5A6', '#2FA35A', '#9BD800', '#E8C400', '#FF8A1F', '#E5484D', '#F0509B', '#8A6A4F', '#3A4254'];
const MONTH = { january: '#12B5A6', february: '#F0509B', march: '#2FA35A', april: '#22B8F0', may: '#9BD800', june: '#E8C400', july: '#E5484D', august: '#FF8A1F', september: '#8A6A4F', october: '#FF8A1F', november: '#1F63E9', december: '#8B5CF6' };
export const monthIn = (title) => Object.keys(MONTH).find(m => new RegExp(`\\b${m}\\b`, 'i').test(title || '')) || null;
export const cardColor = (c) => c.color || MONTH[monthIn(c.title)] || null;
const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => { const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const onColor = (hex) => lum(hex) > .205 ? '#0B0D12' : '#FFFFFF'; // ink or white, whichever reads better
export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
export const toHsv = (hex) => { const [r, g, b] = rgb(hex).map(v => v / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b); const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s: max ? d / max : 0, v: max }; };
export const fromHsv = ({ h, s, v }) => `#${[5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('')}`.toUpperCase();
