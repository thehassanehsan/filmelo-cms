import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { tasksChanged } from '../lib/tasks';
import { TaskForm } from './TaskForm';
import { Modal, Spinner, toast } from './ui';

// New task from anywhere
export const CreateTask = ({ onClose }) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    Promise.all([api.get('/projects'), api.get('/users')]).then(([projects, users]) => setData({ projects, users })).catch(e => { toast.error(e.message); onClose(); });
  }, [onClose]);
  return (
    <Modal open onClose={onClose} title="New task" size="modal-lg">
      {!data ? <div className="center-pad"><Spinner/></div>
        : <TaskForm projects={data.projects} users={data.users} onClose={onClose} onSave={async f => { await api.post('/tasks', f); tasksChanged(); toast.success('Task created'); }}/>}
    </Modal>
  );
};
