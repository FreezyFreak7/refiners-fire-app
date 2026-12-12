import React from 'react';

interface BackgroundShellProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Pippin's page ground: a plain cream surface with one soft oat hill along the bottom edge.
 * No animation, no glow layers.
 */
const BackgroundShell: React.FC<BackgroundShellProps> = ({ children, className }) => {
  return (
    <div
      className={`relative min-h-screen w-full overflow-hidden bg-soot-950 text-ash-200 ${
        className || ''
      }`}
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute inset-x-[-10%] bottom-[-18vh] h-[36vh] rounded-[50%] bg-soot-800" />
      </div>

      <div className="relative">{children}</div>
    </div>
  );
};

export default BackgroundShell;
