import {
  BadgeCheck,
  BarChart3,
  Briefcase,
  Code2,
  Compass,
  Database,
  Eye,
  FileText,
  Globe,
  KanbanSquare,
  Megaphone,
  Orbit,
  ShieldCheck,
  TrendingUp,
  Workflow,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.FC<LucideProps>> = {
  Orbit,
  Globe,
  BarChart3,
  Code2,
  Briefcase,
  FileText,
  ShieldCheck,
  Compass,
  Megaphone,
  Eye,
  Workflow,
  KanbanSquare,
  TrendingUp,
  Database,
  BadgeCheck,
};

export function DeptIcon({
  name,
  className = 'w-4 h-4',
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = ICON_MAP[name] || Orbit;
  return <Icon className={className} style={style} />;
}
