import {
  LayoutDashboard,
  CheckCircle2,
  BookOpen,
  Target,
  CalendarCheck2,
  BarChart3,
  Settings,
} from "lucide-react";
import type { NavItem } from "@/lib/constants";

interface NavIconProps {
  icon: NavItem["icon"];
  className?: string;
}

export function NavIcon({ icon, className }: NavIconProps) {
  switch (icon) {
    case "overview":
      return <LayoutDashboard className={className} />;
    case "habits":
      return <CheckCircle2 className={className} />;
    case "journal":
      return <BookOpen className={className} />;
    case "goals":
      return <Target className={className} />;
    case "planner":
      return <CalendarCheck2 className={className} />;
    case "analytics":
      return <BarChart3 className={className} />;
    case "settings":
      return <Settings className={className} />;
  }
}
