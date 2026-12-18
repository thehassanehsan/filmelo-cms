// tint: flat overlay strength measured so white text keeps 4.5:1 on that photo
export const SCENES = [
  { id: 'pier',   name: 'Pier at dusk',  tint: 0.40, color: '#39373F' },
  { id: 'lake',   name: 'Mountain lake', tint: 0.48, color: '#384C4B' },
  { id: 'valley', name: 'Valley',        tint: 0.44, color: '#282B2D' },
  { id: 'peaks',  name: 'Granite peaks', tint: 0.48, color: '#53504F' },
  { id: 'night',  name: 'Night summit',  tint: 0.24, color: '#1B262E' },
  { id: 'shore',  name: 'Shoreline',     tint: 0.48, color: '#3B5E71' },
  { id: 'canyon', name: 'Canyon',        tint: 0.42, color: '#3B2423' },
  { id: 'dunes',  name: 'Dunes',         tint: 0.52, color: '#454645' },
];
export const sceneUrl = (id, size = '') => `/scenes/${id}${size}.webp`;
