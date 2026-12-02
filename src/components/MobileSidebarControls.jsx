import { useEffect } from 'react';
import { Menu, X } from 'lucide-react';

export default function MobileSidebarControls({ open, onToggle, onClose, sidebarId }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      <button
        type="button"
        className="mobile-sidebar-toggle"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        aria-controls={sidebarId}
        onClick={onToggle}
      >
        {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
        <span>{open ? 'Close' : 'Menu'}</span>
      </button>
      {open && (
        <button
          type="button"
          className="mobile-sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={onClose}
        />
      )}
    </>
  );
}
