import { Sun, Moon } from '../lib/icons';
import { useAuth } from '../context/AuthContext';

// A single button, for the top of a phone
export const ThemeButton = () => { const { theme, toggleTheme } = useAuth(); return <button className="topbar-icon-btn theme-btn" data-quiet onClick={toggleTheme} aria-label={theme === 'dark' ? 'Change to light mode' : 'Change to dark mode'}>{theme === 'dark' ? <Moon size={24}/> : <Sun size={24}/>}</button>; };

export const ThemeSwitch = () => {
  const { theme, toggleTheme } = useAuth();
  return (
    <button type="button" className="theme-switch" role="switch" aria-checked={theme === 'dark'} aria-label="Dark mode" onClick={toggleTheme}>
      <i>{theme === 'dark' ? <Moon size={15}/> : <Sun size={15}/>}</i>
    </button>
  );
};
