'use client';

import React, { useEffect, useState } from 'react';

const videoSources = {
  login: '/videos/auth-login-study.mp4',
  signup: '/videos/auth-signup-study.mp4',
};

interface StudyVideoPanelProps {
  variant: 'login' | 'signup';
  className?: string;
}

export default function StudyVideoPanel({
  variant,
  className = '',
}: StudyVideoPanelProps) {
  const src = videoSources[variant];
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <div
      className={`absolute inset-0 w-full h-full overflow-hidden pointer-events-none bg-[#090D1A] ${className}`}
    >
      {/* Ambient fallback gradient mesh (visible during load, reduced motion, or video error) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(99,102,241,0.28),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(16,185,129,0.16),transparent_50%)]"
      />

      {!reducedMotion && !videoFailed && (
        <video
          autoPlay
          muted
          loop
          playsInline
          controls={false}
          preload="auto"
          onError={() => setVideoFailed(true)}
          className="relative z-[1] w-full h-full object-cover object-center"
          src={src}
        />
      )}

      <div className="absolute inset-0 z-[2] bg-black/30 pointer-events-none" />
    </div>
  );
}
