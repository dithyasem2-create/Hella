import React, { memo, useEffect, useRef, useState } from "react";
import {
  ArrowUpToLine,
  Minus,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { PlacedSticker } from "../types";

export const DEFAULT_STICKER_SIZE = 52;
export const MIN_STICKER_SIZE = 24;
export const MAX_STICKER_SIZE = 220;
const SIZE_STEP = 16;

export const STICKER_EMOJIS = [
  "🍒",
  "🎀",
  "✨",
  "🦋",
  "💜",
  "🖤",
  "🔮",
  "💋",
  "🌙",
  "⭐",
  "🎧",
  "📸",
  "🍓",
  "💿",
  "🕯️",
  "🧷",
  "💌",
  "🪄",
];

function clampSize(val: number): number {
  return Math.max(MIN_STICKER_SIZE, Math.min(MAX_STICKER_SIZE, Math.round(val)));
}

interface StickerTrayProps {
  open: boolean;
  onClose: () => void;
  onDropSticker: (emoji: string) => void;
  stickerCount: number;
}

export const StickerTray: React.FC<StickerTrayProps> = memo(({
  open,
  onClose,
  onDropSticker,
  stickerCount,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Sticker stash"
      className="paper-card rounded-xl p-3 sm:p-4 mb-5 relative z-30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="font-hand text-2xl font-bold leading-none">
            sticker stash
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            tap to drop on this page · tap a placed sticker to resize, rotate, or delete ({stickerCount} on page)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sticker stash"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STICKER_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onDropSticker(emoji)}
            aria-label={`Add ${emoji} sticker to page`}
            className="min-h-[44px] min-w-[44px] rounded-lg bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] text-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
});

interface StickerCanvasLayerProps {
  stickers: PlacedSticker[];
  containerRef: React.RefObject<HTMLDivElement | null>;
  onCommitStickers: (next: PlacedSticker[]) => void;
  onRemoveSticker: (id: string) => void;
}

type ActiveGesture =
  | {
      mode: "move";
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      containerWidth: number;
      currentDx: number;
      currentDy: number;
      moved: boolean;
    }
  | {
      mode: "resize";
      id: string;
      centerXInContainer: number;
      centerYInContainer: number;
      centerClientX: number;
      centerClientY: number;
      startDist: number;
      origSize: number;
      targetSize: number;
      containerWidth: number;
    }
  | {
      mode: "rotate";
      id: string;
      centerClientX: number;
      centerClientY: number;
      startPointerAngle: number;
      origRotation: number;
      targetRotation: number;
      moved: boolean;
    };

export const StickerCanvasLayer: React.FC<StickerCanvasLayerProps> = memo(({
  stickers,
  containerRef,
  onCommitStickers,
  onRemoveSticker,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gesturingId, setGesturingId] = useState<string | null>(null);

  const stickerBoxRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const emojiRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const gestureRef = useRef<ActiveGesture | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;

  useEffect(() => {
    if (selectedId && !stickers.some((s) => s.id === selectedId)) {
      setSelectedId(null);
    }
  }, [stickers, selectedId]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Tap/click empty spot on the page to deselect (passive listener)
  useEffect(() => {
    if (!selectedId) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest(`[data-sticker-id="${selectedId}"]`)) {
        return;
      }
      setSelectedId(null);
    };
    window.addEventListener("pointerdown", handleOutsidePointerDown, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [selectedId]);

  // Desktop Delete / Backspace removes selected sticker when not typing in a field
  useEffect(() => {
    if (!selectedId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onRemoveSticker(selectedId);
      setSelectedId(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedId, onRemoveSticker]);

  const getContainerWidth = () => {
    return Math.max(containerRef.current?.clientWidth ?? 360, 200);
  };

  const applyCenterPreservingResize = (
    sticker: PlacedSticker,
    newSizeRaw: number,
    containerWidth: number
  ): PlacedSticker => {
    const oldSize = sticker.size ?? DEFAULT_STICKER_SIZE;
    const newSize = clampSize(newSizeRaw);
    const centerX = (sticker.x / 100) * containerWidth + oldSize / 2;
    const centerY = sticker.y + oldSize / 2;
    const newLeftPx = centerX - newSize / 2;
    const newTopPx = Math.max(4, centerY - newSize / 2);
    const newXPercent = Math.max(
      -5,
      Math.min(95, (newLeftPx / containerWidth) * 100)
    );
    return {
      ...sticker,
      size: newSize,
      x: newXPercent,
      y: newTopPx,
    };
  };

  const scheduleFrameTransform = () => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const g = gestureRef.current;
      if (!g) return;

      if (g.mode === "move") {
        const boxEl = stickerBoxRefs.current[g.id];
        if (boxEl) {
          boxEl.style.transform = `translate3d(${g.currentDx}px, ${g.currentDy}px, 0)`;
        }
        return;
      }

      if (g.mode === "resize") {
        const boxEl = stickerBoxRefs.current[g.id];
        if (boxEl) {
          const scale = g.targetSize / g.origSize;
          boxEl.style.transform = `scale(${scale})`;
        }
        return;
      }

      if (g.mode === "rotate") {
        const emojiEl = emojiRefs.current[g.id];
        if (emojiEl) {
          emojiEl.style.transform = `rotate(${g.targetRotation}deg)`;
        }
      }
    });
  };

  const tapCandidateRef = useRef<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const handleStickerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    sticker: PlacedSticker
  ) => {
    // On touch, unselected stickers allow natural pan-y scrolling until tapped to select
    if (e.pointerType !== "mouse" && selectedId !== sticker.id) {
      tapCandidateRef.current = {
        id: sticker.id,
        x: e.clientX,
        y: e.clientY,
      };
      return;
    }

    tapCandidateRef.current = null;
    e.stopPropagation();
    const containerWidth = getContainerWidth();
    e.currentTarget.setPointerCapture(e.pointerId);

    gestureRef.current = {
      mode: "move",
      id: sticker.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: sticker.x,
      origY: sticker.y,
      containerWidth,
      currentDx: 0,
      currentDy: 0,
      moved: false,
    };
    setGesturingId(sticker.id);
    setSelectedId(sticker.id);
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    sticker: PlacedSticker
  ) => {
    e.stopPropagation();
    const containerEl = containerRef.current;
    const containerWidth = getContainerWidth();
    const size = sticker.size ?? DEFAULT_STICKER_SIZE;
    const centerXInContainer = (sticker.x / 100) * containerWidth + size / 2;
    const centerYInContainer = sticker.y + size / 2;

    let centerClientX = e.clientX - size / 2;
    let centerClientY = e.clientY - size / 2;
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      centerClientX = rect.left + centerXInContainer;
      centerClientY = rect.top + centerYInContainer;
    }

    const startDist = Math.max(
      Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY),
      12
    );

    e.currentTarget.setPointerCapture(e.pointerId);
    gestureRef.current = {
      mode: "resize",
      id: sticker.id,
      centerXInContainer,
      centerYInContainer,
      centerClientX,
      centerClientY,
      startDist,
      origSize: size,
      targetSize: size,
      containerWidth,
    };
    setGesturingId(sticker.id);
  };

  const handleRotatePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    sticker: PlacedSticker
  ) => {
    e.stopPropagation();
    const containerEl = containerRef.current;
    const containerWidth = getContainerWidth();
    const size = sticker.size ?? DEFAULT_STICKER_SIZE;
    const centerXInContainer = (sticker.x / 100) * containerWidth + size / 2;
    const centerYInContainer = sticker.y + size / 2;

    let centerClientX = e.clientX;
    let centerClientY = e.clientY + size;
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      centerClientX = rect.left + centerXInContainer;
      centerClientY = rect.top + centerYInContainer;
    }

    const startPointerAngle =
      (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) /
      Math.PI;

    e.currentTarget.setPointerCapture(e.pointerId);
    gestureRef.current = {
      mode: "rotate",
      id: sticker.id,
      centerClientX,
      centerClientY,
      startPointerAngle,
      origRotation: sticker.rotation,
      targetRotation: sticker.rotation,
      moved: false,
    };
    setGesturingId(sticker.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g) return;
    e.preventDefault();
    e.stopPropagation();

    if (g.mode === "move") {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        g.moved = true;
      }
      const dxPercent = (dx / g.containerWidth) * 100;
      const clampedX = Math.max(-5, Math.min(95, g.origX + dxPercent));
      const clampedY = Math.max(4, g.origY + dy);
      g.currentDx = ((clampedX - g.origX) / 100) * g.containerWidth;
      g.currentDy = clampedY - g.origY;
      scheduleFrameTransform();
      return;
    }

    if (g.mode === "resize") {
      const dist = Math.hypot(
        e.clientX - g.centerClientX,
        e.clientY - g.centerClientY
      );
      g.targetSize = clampSize(g.origSize * (dist / g.startDist));
      scheduleFrameTransform();
      return;
    }

    if (g.mode === "rotate") {
      const currentAngle =
        (Math.atan2(e.clientY - g.centerClientY, e.clientX - g.centerClientX) *
          180) /
        Math.PI;
      const delta = currentAngle - g.startPointerAngle;
      if (Math.abs(delta) > 2) {
        g.moved = true;
      }
      g.targetRotation = Math.round(g.origRotation + delta);
      scheduleFrameTransform();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>, stickerId?: string) => {
    const tap = tapCandidateRef.current;
    if (!gestureRef.current && tap && stickerId && tap.id === stickerId) {
      tapCandidateRef.current = null;
      const dist = Math.hypot(e.clientX - tap.x, e.clientY - tap.y);
      if (dist < 10) {
        setSelectedId(stickerId);
      }
      return;
    }

    const g = gestureRef.current;
    if (!g) return;
    e.stopPropagation();

    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }

    const boxEl = stickerBoxRefs.current[g.id];
    if (boxEl) {
      boxEl.style.transform = "";
    }

    const currentList = stickersRef.current;

    if (g.mode === "move" && g.moved) {
      const nextX = Math.max(
        -5,
        Math.min(95, g.origX + (g.currentDx / g.containerWidth) * 100)
      );
      const nextY = Math.max(4, g.origY + g.currentDy);
      onCommitStickers(
        currentList.map((s) =>
          s.id === g.id ? { ...s, x: nextX, y: nextY } : s
        )
      );
    } else if (g.mode === "resize" && g.targetSize !== g.origSize) {
      onCommitStickers(
        currentList.map((s) => {
          if (s.id !== g.id) return s;
          const newLeftPx = g.centerXInContainer - g.targetSize / 2;
          const newTopPx = Math.max(4, g.centerYInContainer - g.targetSize / 2);
          return {
            ...s,
            size: g.targetSize,
            x: Math.max(-5, Math.min(95, (newLeftPx / g.containerWidth) * 100)),
            y: newTopPx,
          };
        })
      );
    } else if (g.mode === "rotate") {
      const nextRot = g.moved ? g.targetRotation : (g.origRotation + 15) % 360;
      onCommitStickers(
        currentList.map((s) =>
          s.id === g.id ? { ...s, rotation: nextRot } : s
        )
      );
    }

    gestureRef.current = null;
    setGesturingId(null);
  };

  const handleStepSize = (sticker: PlacedSticker, delta: number) => {
    const containerWidth = getContainerWidth();
    const currentSize = sticker.size ?? DEFAULT_STICKER_SIZE;
    const updated = applyCenterPreservingResize(
      sticker,
      currentSize + delta,
      containerWidth
    );
    onCommitStickers(
      stickers.map((s) => (s.id === sticker.id ? updated : s))
    );
  };

  const handleBringToFront = (id: string) => {
    const target = stickers.find((s) => s.id === id);
    if (!target) return;
    onCommitStickers([...stickers.filter((s) => s.id !== id), target]);
  };

  return (
    <div
      aria-label="Placed stickers"
      className="pointer-events-none absolute inset-0 z-20 overflow-visible"
    >
      {stickers.map((sticker) => {
        const size = sticker.size ?? DEFAULT_STICKER_SIZE;
        const isSelected = selectedId === sticker.id;
        const isGesturing = gesturingId === sticker.id;
        const showToolbarBelow = sticker.y < 68;

        return (
          <div
            key={sticker.id}
            ref={(el) => {
              stickerBoxRefs.current[sticker.id] = el;
            }}
            data-sticker-id={sticker.id}
            style={{
              left: `${sticker.x}%`,
              top: `${sticker.y}px`,
              width: `${size}px`,
              height: `${size}px`,
              zIndex: isSelected ? 40 : 20,
              willChange: isGesturing ? "transform" : "auto",
              transformOrigin: "center center",
            }}
            className="pointer-events-auto absolute select-none"
          >
            {/* Draggable sticker body */}
            <div
              role="button"
              tabIndex={0}
              aria-label={`Draggable ${sticker.emoji} sticker, size ${size}px`}
              aria-pressed={isSelected}
              onPointerDown={(e) => handleStickerPointerDown(e, sticker)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => handlePointerUp(e, sticker.id)}
              onPointerCancel={(e) => handlePointerUp(e, sticker.id)}
              onKeyDown={(e) => {
                if (e.key === "Delete" || e.key === "Backspace") {
                  e.preventDefault();
                  onRemoveSticker(sticker.id);
                  setSelectedId(null);
                } else if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId((prev) =>
                    prev === sticker.id ? null : sticker.id
                  );
                }
              }}
              style={{ touchAction: isSelected ? "none" : "pan-y" }}
              className={`w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing rounded-md ${
                isSelected
                  ? "border-2 border-dashed border-[var(--accent-primary)] bg-[var(--bg-paper)]/25"
                  : "border-2 border-transparent"
              }`}
            >
              <span
                ref={(el) => {
                  emojiRefs.current[sticker.id] = el;
                }}
                style={{
                  fontSize: `${Math.round(size * 0.78)}px`,
                  lineHeight: 1,
                  transform: `rotate(${sticker.rotation}deg)`,
                  textShadow: "0 2px 6px rgba(13, 10, 20, 0.35)",
                }}
                className="pointer-events-none block"
              >
                {sticker.emoji}
              </span>
            </div>

            {/* Selected state controls: attached toolbar + bottom-right resize handle */}
            {isSelected && (
              <>
                <div
                  role="toolbar"
                  aria-label="Sticker controls"
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`absolute flex items-center gap-0.5 p-1 rounded-lg border border-[var(--border-paper)] bg-[var(--bg-paper)] shadow-md z-50 whitespace-nowrap ${
                    showToolbarBelow ? "top-full mt-2" : "bottom-full mb-2"
                  } ${
                    sticker.x < 25
                      ? "left-0"
                      : sticker.x > 65
                        ? "right-0"
                        : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStepSize(sticker, -SIZE_STEP);
                    }}
                    disabled={size <= MIN_STICKER_SIZE}
                    aria-label="Make sticker smaller"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-paper-alt)] disabled:opacity-35"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStepSize(sticker, SIZE_STEP);
                    }}
                    disabled={size >= MAX_STICKER_SIZE}
                    aria-label="Make sticker bigger"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-paper-alt)] disabled:opacity-35"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => handleRotatePointerDown(e, sticker)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{ touchAction: "none" }}
                    aria-label="Rotate sticker (tap or drag)"
                    title="Tap or drag to rotate"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-paper-alt)] cursor-grab active:cursor-grabbing"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleBringToFront(sticker.id);
                    }}
                    aria-label="Bring sticker to front"
                    title="Bring to front"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-paper-alt)]"
                  >
                    <ArrowUpToLine className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSticker(sticker.id);
                      setSelectedId(null);
                    }}
                    aria-label="Delete sticker"
                    title="Delete sticker"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded text-[#ff4fa3] hover:bg-[#ff4fa3]/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Bottom-right corner resize handle (44px touch target) */}
                <button
                  type="button"
                  aria-label="Drag to resize sticker"
                  onPointerDown={(e) => handleResizePointerDown(e, sticker)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ touchAction: "none" }}
                  className="absolute -bottom-5 -right-5 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-nwse-resize z-50"
                >
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: "var(--accent-primary)",
                      borderColor: "var(--bg-paper)",
                    }}
                    className="w-4 h-4 rounded-full border-2 shadow-sm block"
                  />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});
