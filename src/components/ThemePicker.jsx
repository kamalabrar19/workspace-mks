import { useRef, useState } from 'react';
import { Check, Palette, X, Sparkles } from 'lucide-react';
import { WORKSPACE_THEMES } from '../../shared/workspaceThemes.js';
import { useTheme } from '../context/ThemeContext.jsx';

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const dialog = useRef(null);
  const opener = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function select(id, button) {
    setBusy(true); setMessage('');
    try { await setTheme(id); setMessage('Tema tersimpan untuk akun Anda.'); }
    catch (error) { setMessage(error.message || 'Tema belum tersimpan. Coba lagi.'); }
    finally { setBusy(false); requestAnimationFrame(() => { if (dialog.current?.open) button.focus(); }); }
  }
  return <>
    <button ref={opener} className="mks-theme-trigger" title="Ganti tema workspace" onClick={() => { setMessage(''); dialog.current.showModal(); }}><Palette size={17} /><span>Tema</span><i style={{ background: theme.colors[3] }} /></button>
    <dialog className="mks-theme-dialog" ref={dialog} aria-labelledby="theme-title" onClose={() => opener.current?.focus()} onClick={event => { if (event.target === dialog.current) { const rect = dialog.current.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current.close(); } }}>
      <div className="mks-theme-heading"><div><p className="mks-eyebrow"><Sparkles size={14} /> MAKE IT YOURS</p><h2 id="theme-title">Suasana baru, ide baru.</h2><p>Pilih ruang yang paling terasa seperti Anda.</p></div><button className="mks-icon-button" aria-label="Tutup pilihan tema" onClick={() => dialog.current.close()}><X size={21} /></button></div>
      <div className="mks-theme-grid">{WORKSPACE_THEMES.map(option => <button key={option.id} disabled={busy} aria-pressed={theme.id === option.id} className="mks-theme-option" onClick={event => select(option.id, event.currentTarget)}>
        <div className="mks-theme-preview" aria-hidden="true" style={{ '--preview-bg': option.colors[0], '--preview-surface': option.colors[1], '--preview-ink': option.colors[4], '--preview-accent': option.colors[3], '--preview-soft': option.colors[2] }}><div className="mks-preview-nav"><i /><i /><i /></div><div className="mks-preview-body"><div className="mks-preview-line" /><div className="mks-preview-title" /><div className="mks-preview-cards"><i /><i /><i /></div></div><span className="mks-preview-orb" /></div>
        <div className="mks-theme-option-title"><strong>{option.name}</strong>{theme.id === option.id && <Check size={17} />}</div><p>{option.mood}</p><div className="mks-theme-swatches" aria-hidden="true">{option.colors.slice(1, 5).map(color => <i key={color} style={{ background: color }} />)}</div>
      </button>)}</div>
      <div className="mks-theme-footer"><span role="status">{busy ? 'Menyimpan suasana baru…' : message || 'Personal untuk akun Anda · tersinkron antarperangkat'}</span><button className="mks-primary" onClick={() => dialog.current.close()}>Selesai</button></div>
    </dialog>
  </>;
}
