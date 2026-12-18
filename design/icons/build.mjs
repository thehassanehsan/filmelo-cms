// Keeps only the icon shapes Filmelo uses, in the one weight it uses, from Phosphor (MIT).
// To add an icon: add "Name": ["PhosphorName", "duotone"] to list.json, then from frontend/ run: node ../design/icons/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const list = JSON.parse(readFileSync(new URL('./list.json', import.meta.url)));
const draw = (name, weight) => {
  const src = readFileSync(`node_modules/@phosphor-icons/react/dist/defs/${name}.es.js`, 'utf8');
  const at = src.indexOf(`"${weight}"`), next = [...src.slice(at + 3).matchAll(/"(?:bold|duotone|fill|light|regular|thin)",/g)].map(m => at + 3 + m.index).find(i => i > at + 4) ?? src.length;
  const shape = [...src.slice(at, next).matchAll(/d: "([^"]+)"(?:,\s*opacity: "([^"]+)")?/g)].map(([, d, o]) => `<path d="${d}"${o ? ` opacity="${o}"` : ''}/>`).join('');
  if (at < 0 || !shape) throw new Error(`No ${weight} shape for ${name}`);
  return shape;
};
const lines = Object.entries(list).map(([name, [shape, weight, solid]]) => `export const ${name} = icon('${draw(shape, weight)}'${solid ? `, '${draw(shape, 'fill')}'` : ''});`);
writeFileSync('src/lib/icons.jsx', `// Made by design/icons/build.mjs. Shapes: Phosphor Icons, MIT licence.
const icon = (shape, solid) => ({ size = '1em', strokeWidth, fill, ...p }) => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden="true" {...p} dangerouslySetInnerHTML={{ __html: solid && fill && fill !== 'none' ? solid : shape }}/>;

${lines.join('\n')}
`);
