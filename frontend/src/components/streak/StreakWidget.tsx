'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Check } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { StreakOut } from '@/types';
import { itemEntranceVariants } from '@/lib/motion';

interface StreakWidgetProps {
  streak: StreakOut | null;
  completedMinutesToday?: number;
}

export default function StreakWidget({ streak, completedMinutesToday = 0 }: StreakWidgetProps) {
  const currentStreak = streak?.current_streak ?? 0;
  const longestStreak = streak?.longest_streak ?? 0;
  const nextMilestone = currentStreak < 7 ? 7 : currentStreak < 14 ? 14 : Math.max(30, currentStreak + 1);
  const progressPercent = Math.min(100, Math.round((currentStreak / nextMilestone) * 100));

  // Build real rolling 7-day strip ending today using streak count + last_study_date
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const lastStudyStr = streak?.last_study_date ? streak.last_study_date.slice(0, 10) : null;

  const activeDateSet = new Set<string>();
  if (completedMinutesToday > 0) {
    activeDateSet.add(todayStr);
  }
  if (currentStreak > 0 && lastStudyStr) {
    const anchor = new Date(`${lastStudyStr}T00:00:00`);
    for (let offset = 0; offset < Math.min(currentStreak, 7); offset++) {
      activeDateSet.add(format(subDays(anchor, offset), 'yyyy-MM-dd'));
    }
  }

  const weeklyDays = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(today, 6 - i);
    const dateKey = format(d, 'yyyy-MM-dd');
    return {
      key: dateKey,
      label: format(d, 'EEEEE'),
      isToday: i === 6,
      completed: activeDateSet.has(dateKey),
    };
  });

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 hover:border-white/[0.12] light:hover:border-slate-300 p-5 space-y-4 transition-colors duration-200 shadow-none light:shadow-sm"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-medium text-zinc-400 light:text-slate-500">
            Weekly Rhythm
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <h3 className="text-xl font-semibold text-zinc-100 light:text-slate-900 tabular-nums">
              {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
            </h3>
            <span className="text-xs text-zinc-500 light:text-slate-400 tabular-nums">
              Best {longestStreak}d
            </span>
          </div>
        </div>
        <div
          className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
            currentStreak > 0
              ? 'bg-amber-500/10 border-amber-500/20 text-amber-400 light:bg-amber-50 light:border-amber-200 light:text-amber-600'
              : 'bg-white/[0.04] border-white/[0.06] text-zinc-400 light:bg-slate-100 light:border-slate-200 light:text-slate-500'
          }`}
        >
          <Flame className="w-4 h-4" />
        </div>
      </div>

      {/* 7-Day Minimal Check Strip */}
      <div className="grid grid-cols-7 gap-1.5">
        {weeklyDays.map((d) => (
          <div key={d.key} className="flex flex-col items-center gap-1.5">
            <div
              className={`w-full h-9 rounded-xl border flex items-center justify-center transition-colors ${
                d.completed
                  ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400 light:bg-emerald-50 light:border-emerald-200 light:text-emerald-600'
                  : d.isToday
                  ? 'bg-white/[0.04] border-indigo-400/35 text-zinc-400 light:bg-indigo-50/40 light:border-indigo-300 light:text-indigo-600'
                  : 'bg-white/[0.02] border-white/[0.05] text-zinc-600 light:bg-slate-50 light:border-slate-200/70 light:text-slate-300'
              }`}
            >
              {d.completed ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <span className={`h-1.5 w-1.5 rounded-full ${d.isToday ? 'bg-indigo-400' : 'bg-current opacity-40'}`} />
              )}
            </div>
            <span
              className={`text-[10px] font-medium ${
                d.isToday
                  ? 'text-zinc-200 light:text-slate-900 font-semibold'
                  : 'text-zinc-500 light:text-slate-400'
              }`}
            >
              {d.label}
            </span>
          </div>
        ))}
      </div>

      {/* Milestone Progress */}
      <div className="pt-1 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-zinc-500 light:text-slate-500">
          <span>Next milestone</span>
          <span className="font-mono text-zinc-300 light:text-slate-700 tabular-nums">
            {currentStreak}/{nextMilestone}d
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-white/[0.06] light:bg-slate-100 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-emerald-400/80 light:bg-emerald-500"
          />
        </div>
      </div>
    </motion.section>
  );
}
