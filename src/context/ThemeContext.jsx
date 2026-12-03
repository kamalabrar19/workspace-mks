import { createContext, useContext, useLayoutEffect } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getWorkspaceTheme } from '../../shared/workspaceThemes.js';

const ThemeContext = createContext(null);
export function ThemeProvider({ children }) {
  const { user, updatePreferences } = useAuth();
  const theme = getWorkspaceTheme(user?.uiTheme);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.workspaceTheme = theme.id;
    root.dataset.appearance = theme.mode;
    const [canvas, surface, elevated, decorative, ink] = theme.colors;
    const tokens = { canvas, surface, elevated, decorative, ink, accent: theme.accent, soft: theme.soft, line: theme.border, muted: theme.muted, heading: theme.font, 'on-accent': theme.mode === 'dark' ? canvas : '#ffffff' };
    for (const [key, value] of Object.entries(tokens)) root.style.setProperty(`--mks-${key}`, value);
    root.style.colorScheme = theme.mode;
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme: uiTheme => updatePreferences({ uiTheme }) }}>{children}</ThemeContext.Provider>;
}
export function useTheme() { return useContext(ThemeContext); }
