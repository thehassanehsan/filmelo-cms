import { api } from '../utils/api';
import { toast } from '../components/ui';
import { play } from './sound';
import { tasksChanged } from './tasks';

// Someone on the team picks a video for themselves, or puts it back. The server lets only one person have it.
export const dropTask = async (t) => { try { await api.post(`/tasks/${t.id}/drop`); tasksChanged(); toast.success(`${t.title} is back on the board`); } catch (e) { toast.error(e.message); tasksChanged(); } };
export const takeTask = async (t) => { try { await api.post(`/tasks/${t.id}/take`); play('stage', 2); toast.success(`${t.title} is yours. It’s in My tasks now`, { label: 'Undo', run: () => dropTask(t) }); } catch (e) { toast.error(e.message); } tasksChanged(); };
