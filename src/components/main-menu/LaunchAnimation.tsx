import React, { useEffect, useState } from 'react';
import { P, fredoka } from '../ui/Pippin';

interface LaunchAnimationProps {
  onComplete: () => void;
}

const LaunchAnimation: React.FC<LaunchAnimationProps> = ({ onComplete }) => {
  const [dismissed, setDismissed] = useState(false);

  const finish = () => {
    if (dismissed) return;
    setDismissed(true);
    onComplete();
  };

  useEffect(() => {
    // Total runtime: 2.5s hold + 0.7s fade-out (see .rf-launch in index.css).
    const timer = window.setTimeout(finish, 3200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (dismissed) return null;

  return (
    <div
      className="rf-launch fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white"
      onClick={finish}
      role="button"
      tabIndex={0}
      aria-label="Skip intro"
    >
      <div className="relative flex items-center justify-center">
        <span className="rf-launch-ring absolute h-40 w-40 rounded-full border-4" style={{ borderColor: P.leaf }} />
        <span className="rf-launch-ring absolute h-40 w-40 rounded-full border-4" style={{ borderColor: P.skyBright, animationDelay: '0.55s' }} />
        <div className="rf-launch-flame"><img src="/pip/waving.webp" width="170" height="170" className="rounded-full" alt="" /></div>
      </div>

      <h1 className="rf-launch-title mt-8 text-center" style={{ ...fredoka, fontWeight: 700, fontSize: 64, color: P.leafEdge, letterSpacing: '-.01em' }}>
        pippin
      </h1>

      <div className="rf-launch-tagline absolute bottom-10" style={{ ...fredoka, fontWeight: 600, fontSize: 14, color: P.muted }}>
        Tap to skip
      </div>
    </div>
  );
};

export default LaunchAnimation;
