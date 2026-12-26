const colors: Record<string, string> = {
  Skill: 'bg-emerald-50 text-emerald-700',
  MCP: 'bg-purple-50 text-purple-700',
  Cursor: 'bg-sky-50 text-sky-700',
  GPT: 'bg-teal-50 text-teal-700',
  Agent: 'bg-orange-50 text-orange-700',
  IDE: 'bg-indigo-50 text-indigo-700',
  CLI: 'bg-slate-100 text-slate-700',
  Framework: 'bg-amber-50 text-amber-700',
  Automation: 'bg-rose-50 text-rose-700',
  Browser: 'bg-cyan-50 text-cyan-700',
};

export const badgeClass = (badge: string) =>
  `inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide ${colors[badge] ?? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'}`;
