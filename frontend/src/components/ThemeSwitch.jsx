import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const ThemeSwitch = () => {
  const { theme, toggleTheme } = useAuth();
  return (
    <button type="button" className="theme-switch" role="switch" aria-checked={theme === 'dark'} aria-label="Dark mode" onClick={toggleTheme}>
      <i>{theme === 'dark' ? <Moon size={15}/> : <Sun size={15}/>}</i>
    </button>
  );
};
