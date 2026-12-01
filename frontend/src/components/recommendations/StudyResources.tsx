'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Sparkles, BookOpen, BrainCircuit, CalendarClock } from 'lucide-react';
import { itemEntranceVariants } from '@/lib/motion';

interface ResourceItem {
  id: string;
  title: string;
  subject: string;
  type: string;
  estimatedTime: string;
  url: string;
}

interface StudyResourcesProps {
  resources?: ResourceItem[];
}

const QUICK_AI_PROMPTS = [
  {
    label: 'Quiz me (MCQs)',
    description: 'Test recall on today’s topics',
    href: '/ai',
    icon: BrainCircuit,
  },
  {
    label: 'Summarize notes',
    description: 'Distill PDFs or YouTube lectures',
    href: '/ai',
    icon: BookOpen,
  },
  {
    label: 'Rebalance schedule',
    description: 'Adjust blocks for today',
    href: '/planner',
    icon: CalendarClock,
  },
];

export default function StudyResources({ resources = [] }: StudyResourcesProps) {
  if (resources.length === 0) {
    return (
      <motion.section
        variants={itemEntranceVariants}
        className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 p-5 space-y-3.5 shadow-none light:shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400 light:text-indigo-600" />
            <h3 className="text-sm font-semibold text-zinc-100 light:text-slate-900">
              Quick Study Tools
            </h3>
          </div>
          <Link
            href="/ai"
            className="text-xs font-medium text-indigo-400 hover:text-indigo-300 light:text-indigo-600 light:hover:text-indigo-500 inline-flex items-center gap-1"
          >
            <span>Open AI</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-2">
          {QUICK_AI_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5 transition-colors hover:border-white/[0.12] hover:bg-white/[0.05] light:bg-slate-50/70 light:border-slate-200/70 light:hover:bg-slate-100/80 light:hover:border-slate-300"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 light:bg-indigo-50 light:border-indigo-200 light:text-indigo-600 shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200 light:text-slate-800 truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-zinc-500 light:text-slate-500 truncate">
                      {item.description}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200 light:text-slate-400 light:group-hover:text-slate-700 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            );
          })}
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      variants={itemEntranceVariants}
      className="rounded-2xl bg-zinc-900/45 light:bg-white border border-white/[0.07] light:border-slate-200/80 overflow-hidden shadow-none light:shadow-sm"
    >
      <div className="px-5 py-4 sm:px-6 border-b border-white/[0.07] light:border-slate-200/80 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-100 light:text-slate-900">
              Study References
            </h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-white/[0.04] light:bg-slate-100 text-zinc-300 light:text-slate-700 border border-white/[0.06] light:border-slate-200">
              {resources.length}
            </span>
          </div>
          <p className="text-xs text-zinc-400 light:text-slate-500 mt-0.5">
            Synced with your active syllabus
          </p>
        </div>
      </div>

      <div className="divide-y divide-white/[0.05] light:divide-slate-100">
        {resources.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.025] light:hover:bg-slate-50 transition-colors duration-150 group"
          >
            <div className="space-y-1 min-w-0 flex-1">
              <span className="text-sm font-medium text-zinc-200 group-hover:text-white light:text-slate-800 light:group-hover:text-slate-950 transition-colors truncate block">
                {item.title}
              </span>
              <div className="flex items-center gap-2 text-xs text-zinc-400 light:text-slate-500 flex-wrap">
                <span className="text-zinc-300 light:text-slate-700 font-medium">{item.subject}</span>
                <span>·</span>
                <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-white/[0.04] light:bg-slate-100 text-zinc-300 light:text-slate-600 border border-white/[0.06] light:border-slate-200">
                  {item.type}
                </span>
                <span>·</span>
                <span>{item.estimatedTime}</span>
              </div>
            </div>

            <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-200 light:text-slate-400 light:group-hover:text-slate-700 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        ))}
      </div>
    </motion.section>
  );
}
