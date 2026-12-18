import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  accent?: 'red' | 'cyan' | 'neutral';
  icon?: React.ReactNode;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  accent = 'neutral',
  icon
}) => {
  const borderClass =
    accent === 'red' ? 'border-lab-red/40' : accent === 'cyan' ? 'border-lab-cyan/40' : 'border-lab-border';
  return (
    <div className={`rounded-xl border ${borderClass} bg-lab-card p-4 transition-colors`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-lab-muted">{title}</span>
        {icon && <span className="text-lab-muted">{icon}</span>}
      </div>
      <div className="mt-2 font-mono text-2xl font-semibold text-white">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-lab-muted">{subtitle}</div>}
    </div>
  );
};
