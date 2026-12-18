import React from 'react';
import type { DataProvenance } from '../../types';

const PROVENANCE_STYLES: Record<DataProvenance, { label: string; classes: string }> = {
  BROWSER_MEASURED: { label: 'BROWSER MEASURED', classes: 'bg-lab-cyan/10 text-lab-cyan border-lab-cyan/40' },
  VERIFIED_SPEC: { label: 'VERIFIED SPEC', classes: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/40' },
  USER_ENTERED: { label: 'USER ENTERED', classes: 'bg-amber-500/10 text-amber-300 border-amber-500/40' },
  ESTIMATED: { label: 'ESTIMATED', classes: 'bg-purple-500/10 text-purple-300 border-purple-500/40' },
  UNKNOWN: { label: 'UNKNOWN', classes: 'bg-zinc-800 text-zinc-400 border-zinc-700' }
};

export const ProvenanceBadge: React.FC<{ provenance: DataProvenance }> = ({ provenance }) => {
  const style = PROVENANCE_STYLES[provenance];
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] tracking-wider ${style.classes}`}>
      {style.label}
    </span>
  );
};
