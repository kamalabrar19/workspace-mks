export const WORKSPACE_THEMES = [
  { id: 'atelier', name: 'Atelier', mood: 'Hangat, lapang, penuh ide.', mode: 'light', font: 'Georgia, "Times New Roman", serif', colors: ['#f7f3ed', '#fffdf9', '#eee5da', '#c86646', '#292b28', '#736e66'], accent: '#ac482b', soft: '#f6e5db', border: '#e3dbd0', muted: '#706a61' },
  { id: 'sage', name: 'Sage Garden', mood: 'Sedikit jeda. Banyak ruang tumbuh.', mode: 'light', font: 'Georgia, "Times New Roman", serif', colors: ['#f0f4ef', '#fcfefa', '#dfe9dd', '#648468', '#263c31', '#637467'], accent: '#3f674b', soft: '#deeadc', border: '#d4e0d2', muted: '#5b6e61' },
  { id: 'lavender', name: 'Lavender Studio', mood: 'Ringan, playful, tetap fokus.', mode: 'light', font: '"Segoe UI", sans-serif', colors: ['#f5f3fb', '#fffefe', '#eae4f5', '#9275c5', '#362d4d', '#766b89'], accent: '#7350a8', soft: '#eae1f6', border: '#e2d9ee', muted: '#71647f' },
  { id: 'midnight', name: 'Midnight', mood: 'Ruang tenang untuk ide besar.', mode: 'dark', font: '"Segoe UI", sans-serif', colors: ['#111c2a', '#1a293a', '#24364a', '#7dbbc4', '#ecf2f6', '#9daebe'], accent: '#9bd0d6', soft: '#253e4b', border: '#324357', muted: '#a6b7c7' },
  { id: 'rose-noir', name: 'Rose Noir', mood: 'Elegan, intimate, berkarakter.', mode: 'dark', font: 'Georgia, "Times New Roman", serif', colors: ['#241f25', '#302a31', '#40353e', '#cd9aa6', '#f8edf0', '#bba8b2'], accent: '#e2b0bc', soft: '#4b3542', border: '#51414b', muted: '#c4adb9' },
];

export const DEFAULT_THEME = 'atelier';
export function getWorkspaceTheme(id) {
  return WORKSPACE_THEMES.find(theme => theme.id === id) || WORKSPACE_THEMES[0];
}
