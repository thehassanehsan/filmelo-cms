import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { personTree, teamTree } from '../../lib/mind';
import { useWorld } from '../../lib/worldData';
import { MindMap, useNarrow } from '../../components/MindMap';
import { Spinner } from '../../components/ui';

// Everyone, the brands they work on, and the videos inside
export const TeamMapPage = () => {
  const w = useWorld(), narrow = useNarrow(), [params] = useSearchParams(), who = params.get('who');
  const person = w?.people.find(p => p.id === who), root = useMemo(() => w && (person ? personTree(w, person) : teamTree(w)), [w?.tasks, w?.brands, w?.users, who]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!root) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  // Small teams open with their brands showing; phones start with one branch open
  const count = root.kids.reduce((n, k) => n + k.kids.length, 0), start = Object.fromEntries(root.kids.filter((k, i) => narrow || person ? i === 0 : count <= 16).map(k => [k.id, true]));
  return (
    <div className="map-page mind-page">
      <div className="map-title"><h1>{person ? person.name : 'Team map'}</h1><p>{person ? <Link to="/admin/team-map">Show the whole team</Link> : 'Tap a branch to grow it.'}</p></div>
      <MindMap key={`${root.id}${narrow}`} root={root} start={start} label={person ? `Mind map of ${person.name}’s work` : 'Mind map of the team'}/>
    </div>
  );
};
