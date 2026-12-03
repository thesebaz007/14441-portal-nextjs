import { Plug, Rocket, RotateCcw, Stethoscope, Workflow, Zap, type LucideProps } from "lucide-react";

const MAP = { rocket: Rocket, plug: Plug, rollback: RotateCcw, health: Stethoscope, workflow: Workflow };

export function OpIcon({ name, ...props }: { name?: string } & LucideProps) {
  const Icon = (name && MAP[name as keyof typeof MAP]) || Zap;
  return <Icon {...props} />;
}
