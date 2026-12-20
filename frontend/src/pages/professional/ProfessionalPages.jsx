import { TasksPage } from '../admin/TasksPage';
import { ReportsPage } from '../admin/ReportsPage';
import { SettingsPage } from '../admin/ActivityAndSettings';
import { EarningsPage } from '../EarningsPage';

export const ProfessionalTasksPage    = () => <TasksPage role="professional"/>;
export const ProfessionalReportsPage  = () => <ReportsPage readOnly={false}/>;
export const ProfessionalSettingsPage = () => <SettingsPage/>;
export const ProfessionalEarningsPage = () => <EarningsPage/>;
