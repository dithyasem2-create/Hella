import React from "react";

const FONT_FAMILIES = [
  "'Playfair Display', serif",
  "'Abril Fatface', serif",
  "'Anton', sans-serif",
  "'Special Elite', monospace",
];

// High-contrast tile pairs strictly from the Plan It Hella palette
const TILE_STYLES: Array<{ bg: string; fg: string; border?: string }> = [
  { bg: "#0d0a14", fg: "#fff7fc", border: "rgba(203, 178, 255, 0.35)" },
  { bg: "#ff4fa3", fg: "#0d0a14" },
  { bg: "#4b1d8f", fg: "#fff7fc" },
  { bg: "#cbb2ff", fg: "#0d0a14" },
  { bg: "#fff7fc", fg: "#0d0a14", border: "rgba(13, 10, 20, 0.25)" },
  { bg: "#7b3fe4", fg: "#fff7fc" },
];

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface RansomTitleProps {
  text: string;
  size?: "md" | "lg";
  className?: string;
}

export const RansomTitle: React.FC<RansomTitleProps> = React.memo(({
  text,
  size = "lg",
  className = "",
}) => {
  const words = text.split(" ");
  let charIndex = 0;

  return (
    <h1
      aria-label={text}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 select-none ${className}`}
    >
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-flex flex-wrap items-center gap-1">
          {Array.from(word).map((ch) => {
            const idx = charIndex++;
            const seed = hashCode(`${text}-${idx}-${ch}`);
            const font = FONT_FAMILIES[seed % FONT_FAMILIES.length];
            const palette = TILE_STYLES[(seed >> 3) % TILE_STYLES.length];
            const rot = ((seed % 11) - 5) * 1.15; // -5.75deg .. +5.75deg
            const yShift = ((seed >> 5) % 5) - 2; // -2px .. +2px
            const isAnton = font.includes("Anton");
            const isPlayfair = font.includes("Playfair");

            return (
              <span
                key={idx}
                aria-hidden="true"
                style={{
                  fontFamily: font,
                  fontWeight: isPlayfair ? 900 : 400,
                  backgroundColor: palette.bg,
                  color: palette.fg,
                  border: palette.border ? `1px solid ${palette.border}` : "1px solid transparent",
                  transform: `rotate(${rot.toFixed(2)}deg) translateY(${yShift}px)`,
                  boxShadow: "2px 3px 0 rgba(13, 10, 20, 0.35)",
                  letterSpacing: isAnton ? "0.04em" : "0.01em",
                }}
                className={`inline-flex items-center justify-center leading-none rounded-[3px] ${
                  size === "lg"
                    ? "px-2 py-1.5 sm:px-2.5 sm:py-2 text-2xl sm:text-3xl md:text-4xl"
                    : "px-1.5 py-1 text-lg sm:text-xl"
                }`}
              >
                {ch}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
});
