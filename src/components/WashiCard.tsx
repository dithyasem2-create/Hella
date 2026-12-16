import React from "react";

interface WashiCardProps {
  title?: string;
  subtitle?: string;
  tapeColor?: "pink" | "purple" | "lavender";
  tapeTilt?: "left" | "right" | "center";
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const TAPE_COLORS = {
  pink: "bg-[#ff4fa3]/85 text-[#0d0a14]",
  purple: "bg-[#7b3fe4]/85 text-[#fff7fc]",
  lavender: "bg-[#cbb2ff]/90 text-[#0d0a14]",
};

export const WashiCard: React.FC<WashiCardProps> = React.memo(({
  title,
  subtitle,
  tapeColor = "pink",
  tapeTilt = "center",
  headerRight,
  children,
  className = "",
}) => {
  const tiltClass =
    tapeTilt === "left"
      ? "-rotate-2"
      : tapeTilt === "right"
        ? "rotate-2"
        : "-rotate-1";

  return (
    <section
      className={`paper-card relative rounded-xl pt-6 pb-5 px-4 sm:px-5 mt-3 ${className}`}
    >
      <div
        aria-hidden="true"
        className={`washi-tape absolute -top-3 left-1/2 -translate-x-1/2 w-28 sm:w-32 h-6 ${TAPE_COLORS[tapeColor]} ${tiltClass} pointer-events-none`}
      />
      {(title || headerRight) && (
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            {title && (
              <h2 className="font-hand text-2xl sm:text-[26px] font-bold leading-tight text-[var(--text-primary)]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
            )}
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
      )}
      {children}
    </section>
  );
});
