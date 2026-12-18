// A 3D illustration for every brand, picked from its industry and name
const RULES = [
  ['taco',   /taco|mexic|burrito|quesad/i],
  ['donut',  /sweet|dessert|baker|bakery|cake|mithai|ice ?cream|donut|caf[eé]|coffee|chocolate/i],
  ['tooth',  /dent|teeth|smile|clinic|ortho|health|medical/i],
  ['home',   /technical|renovat|mainten|repair|plumb|construct|real ?estate|property|interior|home|clean|hotel|\bhvac\b|\bac\b/i],
  ['burger', /restaurant|food|grill|burger|kitchen|halal|bbq|fast|eat|express|pizza|chicken|street/i],
  ['play',   /film|video|media|studio|photo|entertain|music/i],
];
export const artFor = (c) => {
  const name = c?.company_name || c?.client_name || c?.name || '', industry = c?.industry || '';
  return (RULES.find(([, r]) => r.test(name)) || RULES.find(([, r]) => r.test(industry)) || ['knot'])[0];
};
export const artUrl = (id, small) => `/art/${id}${small ? '-s' : ''}.webp`;
