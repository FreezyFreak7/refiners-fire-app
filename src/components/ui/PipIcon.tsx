import type { NavId } from './AppShell';

export default function PipIcon({ name, size = 26 }: { name: NavId | 'fruit' | 'flame'; size?: number }) {
  return <img src={`/pip/icons/${name}.svg`} width={size} height={size} className="shrink-0" alt="" />;
}
