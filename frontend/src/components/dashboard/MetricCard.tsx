'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { itemEntranceVariants } from '@/lib/motion';

interface MetricCardProps {
  label: string;
  value: string;
  context: string;
  icon: LucideIcon;
  badge?: {
    text: string;
    variant?: 'emerald' | 'amber' | 'zinc' | 'blue';
  };
  progress?: number;
  highlightText?: string;
}

export default function MetricCard({
  label,
  value,
  context,
  icon: Icon,
  badge,
  progress,
  highlightText,
}: MetricCardProps) {
  const getBadgeStyle = (variant: 'emerald' | 'amber' | 'zinc' | 'blue' = 'zinc') => {
    switch (variant) {
      case 'emerald':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 light:bg-emerald-50 light:text-emerald-700 light:border-emerald-200';
      case 'amber':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20 light:bg-amber-50 light:text-amber-800 light:border-amber-200';
      case 'blue':
        return 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20 light:bg-indigo-50 light:text-indigo-700 light:border-indigo-200';
      default:
        return 'bg-white/[0.04] text-zinc-400 border-white/[0.06] light:bg-slate-100 light:text-slate-600 light:border-slate-200';
    }
  };

  return (
    <motion.div
      variants={itemEntranceVariants}
      className="group relative rounded-2xl p-4 sm:p-5 bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 hover:border-white/[0.13] light:hover:border-slate-300 transition-colors duration-200 flex flex-col justify-between shadow-none light:shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-400 light:text-slate-500 tracking-wide">
          {label}
        </span>
        <div className="w-7 h-7 rounded-lg bg-white/[0.04] light:bg-slate-100 border border-white/[0.06] light:border-slate-200/80 flex items-center justify-center text-zinc-400 light:text-slate-500 group-hover:text-zinc-200 light:group-hover:text-slate-700 transition-colors">
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-[1.85rem] font-semibold tracking-tight text-zinc-100 light:text-slate-900 tabular-nums leading-none">
            {value}
          </span>
          {highlightText && (
            <span className="text-xs sm:text-sm text-zinc-500 light:text-slate-400 font-normal tabular-nums">
              {highlightText}
            </span>
          )}
        </div>

        {typeof progress === 'number' && (
          <div className="mt-3 w-full bg-white/[0.06] light:bg-slate-100 rounded-full h-1 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="bg-indigo-400 light:bg-indigo-600 h-full rounded-full"
            />
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-zinc-500 light:text-slate-500">
          <span className="truncate">{context}</span>
          {badge && (
            <span
              className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-medium border ${getBadgeStyle(
                badge.variant
              )}`}
            >
              {badge.text}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
