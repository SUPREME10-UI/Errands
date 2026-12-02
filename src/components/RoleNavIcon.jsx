import {
  Bell,
  BriefcaseBusiness,
  ClipboardList,
  Clock3,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Map,
  MapPin,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';

const icons = {
  Home,
  Package,
  Truck,
  MapPin,
  Wrench,
  FileText,
  Users,
  Mail,
  Settings,
  LayoutDashboard,
  ClipboardList,
  Clock3,
  Star,
  Bell,
  LogOut,
  Map,
  BriefcaseBusiness,
  ShieldCheck,
  Plus,
};

export default function RoleNavIcon({ name, size = 18, ...props }) {
  const Icon = icons[name] || LayoutDashboard;
  return <Icon size={size} aria-hidden="true" {...props} />;
}
