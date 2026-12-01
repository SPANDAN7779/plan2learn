'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp } from 'lucide-react';
import MasteryRow from './MasteryRow';
import { itemEntranceVariants } from '@/lib/motion';

interface SubjectMasteryData {
  subject: string;
  percentage: number;
  trend?: string;
}

interface MasteryPanelProps {
  subjects?: SubjectMasteryData[];
}

export default function MasteryPanel({ subjects = [] }: MasteryPanelProps) {
  const displaySubjects = subjects;
  const avgMastery =
    displaySubjects.length > 0
      ? Math.round(
          displaySubjects.reduce((sum, s) => sum + s.percentage, 0) / displaySubjects.length
        )
      : 0;

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 hover:border-white/[0.12] light:hover:border-slate-300 p-5 space-y-4 transition-colors duration-200 shadow-none light:shadow-sm"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100 light:text-slate-900">
              Subject Mastery
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] light:bg-slate-100 text-zinc-300 light:text-slate-700 border border-white/[0.06] light:border-slate-200 tabular-nums">
              {displaySubjects.length > 0 ? `${avgMastery}%` : '—'}
            </span>
          </div>
          <p className="text-xs text-zinc-400 light:text-slate-500 mt-0.5">
            Completion across scheduled topics
          </p>
        </div>

        <div className="w-8 h-8 rounded-lg bg-white/[0.04] light:bg-slate-100 border border-white/[0.06] light:border-slate-200 flex items-center justify-center text-zinc-400 light:text-slate-500">
          <TrendingUp className="w-4 h-4" />
        </div>
      </div>

      {/* Rows or Clean Compact Empty State */}
      {displaySubjects.length === 0 ? (
        <div className="py-3 text-xs text-zinc-500 light:text-slate-500">
          Subject progress appears automatically once your study blocks are scheduled.
        </div>
      ) : (
        <div className="space-y-2.5">
          {displaySubjects.map((item, index) => (
            <MasteryRow
              key={item.subject}
              subject={item.subject}
              percentage={item.percentage}
              trend={item.trend}
              delay={index * 0.06}
            />
          ))}
        </div>
      )}
    </motion.section>
  );
}
