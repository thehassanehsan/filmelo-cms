import { STEPS, allOf, countOf, monthWords } from '../lib/steps';

// A brand's month as one block for each video, coloured by its step, finished ones on the right
export const BrandBar = ({ p }) => { if (!allOf(p)) return null; const n = countOf(p); return <span className="vblocks" role="img" aria-label={`${monthWords(p)}: ${STEPS.filter(s => n[s.id]).map(s => `${n[s.id]} ${s.label.toLowerCase()}`).join(', ')}`}>{[...STEPS].reverse().flatMap(s => Array.from({ length: Math.min(30, n[s.id]) }, (_, i) => <i key={s.id + i} className={`st-${s.id}`}/>))}</span>; };
