import {
  Activity,
  BookMarked,
  BookOpen,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  Rocket,
  Users,
  Zap,
  type LucideProps,
} from "lucide-react";
import type { NavIcon } from "./nav";

const MAP = {
  layout: LayoutDashboard,
  users: Users,
  pr: GitPullRequest,
  branch: GitBranch,
  book: BookOpen,
  wiki: BookMarked,
  zap: Zap,
  rocket: Rocket,
  activity: Activity,
} satisfies Record<NavIcon, unknown>;

export function NavGlyph({ name, ...props }: { name: NavIcon } & LucideProps) {
  const Icon = MAP[name];
  return <Icon {...props} />;
}
