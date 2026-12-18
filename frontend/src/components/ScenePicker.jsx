import { Check } from '../lib/icons';
import { SCENES, sceneUrl } from '../lib/scenes';
import { useWorkspace } from '../context/WorkspaceContext';
import { Modal } from './ui';

export const ScenePicker = () => {
  const { scene, setSceneId, closePanel } = useWorkspace();
  return (
    <Modal open onClose={closePanel} title="Choose your view" size="modal-lg">
      <p style={{ marginBottom: '1rem' }}>Only you see this. It sits behind Today, the board and the planner.</p>
      <div className="scene-grid">
        {SCENES.map(s => (
          <button key={s.id} className={`scene-pick ${s.id === scene.id ? 'on' : ''}`} aria-pressed={s.id === scene.id} onClick={() => setSceneId(s.id)}>
            <img src={sceneUrl(s.id, '-t')} alt="" loading="lazy" width="320" height="200" />
            <span>{s.name}{s.id === scene.id && <Check size={15}/>}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
};
