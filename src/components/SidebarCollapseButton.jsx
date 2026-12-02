import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export default function SidebarCollapseButton({ collapsed, onToggle, sidebarId }) {
  const label = collapsed ? 'Expand navigation' : 'Collapse navigation';
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <button
      type="button"
      className="portal-sidebar-collapse-button"
      aria-label={label}
      aria-expanded={!collapsed}
      aria-controls={sidebarId}
      title={label}
      onClick={onToggle}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
