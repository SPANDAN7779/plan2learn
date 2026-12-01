'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Layers } from 'lucide-react';
import { ReviewItemOut } from '@/types';
import { itemEntranceVariants, springs } from '@/lib/motion';

interface ReviewQueueProps {
  onSelectReview?: (item: ReviewItemOut) => void;
  items: ReviewItemOut[];
}

export default function ReviewQueue({ onSelectReview, items }: ReviewQueueProps) {
  const pendingCount = items.filter((item) => item.confidence_score !== null && item.confidence_score < 3).length;

  const handleReviewClick = (item: ReviewItemOut) => {
    if (onSelectReview) {
      onSelectReview(item);
    }
  };

  const getUrgencyBadge = (confidenceScore: number | null) => {
    if (confidenceScore === null) {
      return 'text-zinc-400 bg-white/[0.04] border-white/[0.06] light:text-slate-600 light:bg-slate-100 light:border-slate-200';
    }
    if (confidenceScore < 3) {
      return 'text-amber-300 bg-amber-500/10 border-amber-500/20 light:text-amber-800 light:bg-amber-50 light:border-amber-200';
    }
    if (confidenceScore < 4) {
      return 'text-indigo-300 bg-indigo-500/10 border-indigo-500/20 light:text-indigo-700 light:bg-indigo-50 light:border-indigo-200';
    }
    return 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20 light:text-emerald-700 light:bg-emerald-50 light:border-emerald-200';
  };

  const getUrgencyLabel = (confidenceScore: number | null) => {
    if (confidenceScore === null) return 'New';
    if (confidenceScore < 3) return 'Due today';
    if (confidenceScore < 4) return 'Review soon';
    return 'Solid';
  };

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 shadow-none light:shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 sm:px-6 border-b border-white/[0.07] light:border-slate-200/80 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base sm:text-lg font-semibold text-zinc-100 light:text-slate-900">
            Recall &amp; Review Queue
          </h2>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-white/[0.04] light:bg-slate-100 text-zinc-300 light:text-slate-700 border border-white/[0.06] light:border-slate-200 tabular-nums">
            {pendingCount > 0 ? `${pendingCount} due` : `${items.length} topics`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-zinc-400 light:text-slate-500">
          <Layers className="w-3.5 h-3.5" />
          <span>Spaced Recall</span>
        </div>
      </div>

      {/* Review Items List */}
      <div className="divide-y divide-white/[0.05] light:divide-slate-100">
        {items.length === 0 ? (
          <div className="px-6 py-5 flex items-center justify-between gap-4 text-xs text-zinc-400 light:text-slate-500">
            <span>Completed topics enter your spaced-repetition recall queue here.</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <motion.div
                key={item.id}
                layout
                transition={springs.layout}
                className="px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-4 transition-colors duration-150 hover:bg-white/[0.025] light:hover:bg-slate-50/80"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm sm:text-[15px] font-medium truncate block text-zinc-100 light:text-slate-900">
                      {item.topic_name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border ${getUrgencyBadge(
                        item.confidence_score
                      )}`}
                    >
                      {getUrgencyLabel(item.confidence_score)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-400 light:text-slate-500 flex-wrap">
                    <span className="text-zinc-300 light:text-slate-700 font-medium">{item.subject}</span>
                    {item.last_studied && (
                      <>
                        <span className="text-zinc-600 light:text-slate-300">·</span>
                        <span>Last reviewed {item.last_studied}</span>
                      </>
                    )}
                    {item.confidence_score !== null && (
                      <>
                        <span className="text-zinc-600 light:text-slate-300">·</span>
                        <span>Confidence {item.confidence_score}/5</span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleReviewClick(item)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors cursor-pointer light:bg-white light:border-slate-200 light:text-slate-700 light:hover:bg-slate-50"
                >
                  <span>Rate</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </motion.section>
  );
}
