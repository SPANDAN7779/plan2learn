'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import { PlanItem } from '@/types';
import { springs } from '@/lib/motion';

interface StudyTaskItemProps {
  task: PlanItem;
  onToggle: (task: PlanItem) => void;
  onStartFocus: (task: PlanItem) => void;
  isActiveFocus?: boolean;
  showDate?: boolean;
}

export default function StudyTaskItem({
  task,
  onToggle,
  onStartFocus,
  isActiveFocus = false,
  showDate = false,
}: StudyTaskItemProps) {
  const isCompleted = task.completed;

  const getPriorityDot = (tag: string) => {
    switch (tag) {
      case 'High':
        return 'bg-rose-400';
      case 'Weak Area':
        return 'bg-amber-400';
      case 'Spaced Revision':
        return 'bg-indigo-400';
      default:
        return 'bg-zinc-500 light:bg-slate-400';
    }
  };

  const getPriorityStyle = (tag: string) => {
    switch (tag) {
      case 'High':
        return 'bg-rose-500/10 text-rose-300 border-rose-500/20 light:bg-rose-50 light:text-rose-700 light:border-rose-200';
      case 'Weak Area':
        return 'bg-amber-500/10 text-amber-300 border-amber-500/20 light:bg-amber-50 light:text-amber-800 light:border-amber-200';
      case 'Spaced Revision':
        return 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20 light:bg-indigo-50 light:text-indigo-700 light:border-indigo-200';
      default:
        return 'bg-white/[0.04] text-zinc-400 border-white/[0.06] light:bg-slate-100 light:text-slate-600 light:border-slate-200';
    }
  };

  return (
    <motion.div
      layout
      transition={springs.layout}
      className={`group relative px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-4 transition-colors duration-150 ${
        isCompleted
          ? 'bg-zinc-950/25 light:bg-slate-50/70 opacity-70'
          : isActiveFocus
          ? 'bg-indigo-500/[0.05] light:bg-indigo-50/50 border-l-2 border-indigo-400 light:border-indigo-600'
          : 'hover:bg-white/[0.025] light:hover:bg-slate-50/80'
      }`}
    >
      {/* Left: Checkbox & Clean Metadata */}
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onToggle(task)}
          aria-label={isCompleted ? `Mark ${task.topic.name} as incomplete` : `Mark ${task.topic.name} as complete`}
          className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer ${
            isCompleted
              ? 'bg-emerald-500/90 border-emerald-500/90 text-white'
              : 'border-white/20 bg-zinc-900/70 hover:border-indigo-400/60 light:border-slate-300 light:bg-white light:hover:border-indigo-500'
          }`}
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 12 12" fill="none">
            <motion.path
              d="M2.5 6L5 8.5L9.5 3.5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{
                pathLength: isCompleted ? 1 : 0,
                opacity: isCompleted ? 1 : 0,
              }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            />
          </svg>
        </motion.button>

        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="relative inline-block max-w-full">
              <span
                className={`text-sm sm:text-[15px] font-medium transition-colors duration-150 truncate block ${
                  isCompleted
                    ? 'text-zinc-500 light:text-slate-400'
                    : 'text-zinc-100 light:text-slate-900'
                }`}
              >
                {task.topic.name}
              </span>

              <svg
                className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 pointer-events-none overflow-visible"
                aria-hidden="true"
              >
                <motion.line
                  x1="0"
                  y1="2"
                  x2="100%"
                  y2="2"
                  stroke="#71717a"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  initial={false}
                  animate={{
                    pathLength: isCompleted ? 1 : 0,
                    opacity: isCompleted ? 0.85 : 0,
                  }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 light:text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-zinc-300 font-medium light:text-slate-700">
              <span className={`h-1.5 w-1.5 rounded-full ${getPriorityDot(task.priority_tag)}`} />
              {task.topic.subject}
            </span>
            <span className="text-zinc-600 light:text-slate-300">·</span>
            {showDate && task.scheduled_date && (
              <>
                <span className="font-mono text-indigo-300 light:text-indigo-600">
                  {task.scheduled_date.slice(0, 10)}
                </span>
                <span className="text-zinc-600 light:text-slate-300">·</span>
              </>
            )}
            <span className="tabular-nums">
              {task.scheduled_time} ({task.duration_minutes}m)
            </span>
            <span className="text-zinc-600 light:text-slate-300">·</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] font-medium border ${getPriorityStyle(
                task.priority_tag
              )}`}
            >
              {task.priority_tag}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Focus Action */}
      <div className="shrink-0 flex items-center gap-2">
        {isCompleted ? (
          <span className="text-[11px] font-medium text-emerald-400/90 light:text-emerald-700 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/15 light:bg-emerald-50 light:border-emerald-200">
            Done
          </span>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onStartFocus(task)}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer light:bg-indigo-600 light:text-white light:hover:bg-indigo-500"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Focus</span>
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
