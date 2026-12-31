import {useEffect, useRef, useState} from 'react';
import {GripHorizontal, Square, X} from 'lucide-react';
import type {Expression} from '../types';
import {getBuddyColorOption} from '../lib/catalog';

interface FloatingMiniBuddyProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  expression: Expression;
  moodLabel: string;
  isSpeaking: boolean;
  isListening: boolean;
  latestLine: string;
  draw3DFrame?: (ctx: CanvasRenderingContext2D, width: number, height: number) => boolean;
  onPoke: () => void;
  onStopSpeaking: () => void;
  onClose: () => void;
}

export function FloatingMiniBuddy({
  buddyName,
  buddyColor,
  moodLabel,
  isSpeaking,
  isListening,
  latestLine,
  draw3DFrame,
  onPoke,
  onStopSpeaking,
  onClose,
}: FloatingMiniBuddyProps) {
  const [pos, setPos] = useState({x: 16, y: 88});
  const dragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw3DFrame);
  drawRef.current = draw3DFrame;
  const colorOpt = getBuddyColorOption(buddyColor);

  useEffect(() => {
    const id = window.setInterval(() => {
      const c = previewCanvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      drawRef.current?.(ctx, c.width, c.height);
    }, 48);
    return () => clearInterval(id);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxX = Math.max(16, window.innerWidth - 220);
    const maxY = Math.max(16, window.innerHeight - 250);
    setPos({
      x: Math.max(8, Math.min(maxX, dragRef.current.origX + dx)),
      y: Math.max(8, Math.min(maxY, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={{left: `${pos.x}px`, top: `${pos.y}px`, borderColor: colorOpt.hex}}
      className="fixed z-50 w-[212px] rounded-3xl bg-white border-2 shadow-2xl overflow-hidden select-none touch-none"
      role="dialog"
      aria-label={`${buddyName} floating window`}
    >
      {/* Draggable header bar */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex items-center justify-between gap-1 px-3 py-1.5 bg-[#EDF6FC] cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#5D7C8C] shrink-0" />
          <span className="text-xs font-extrabold text-[#0D2532] truncate">{buddyName}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close floating window"
          className="w-6 h-6 rounded-full flex items-center justify-center text-[#4F7080] hover:bg-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live 3D buddy mirror */}
      <div className="p-2.5 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={onPoke}
          aria-label={`Tap ${buddyName}`}
          className={`relative w-full aspect-square rounded-2xl overflow-hidden cursor-pointer transition-transform active:scale-95 ${
            isListening ? 'ring-4 ring-[#00B8D4]/50' : ''
          }`}
          style={{backgroundColor: colorOpt.softBg}}
        >
          <canvas
            ref={previewCanvasRef}
            width={280}
            height={280}
            className="w-full h-full block"
          />
        </button>

        <div className="mt-1.5 text-[10px] font-bold uppercase tracking-wide text-[#00859E]">
          {isSpeaking ? 'Speaking' : isListening ? 'Listening' : moodLabel}
        </div>
        <p className="mt-0.5 text-xs font-semibold text-[#0D2532] line-clamp-2 leading-snug">
          {latestLine}
        </p>

        {isSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF6FC] text-[11px] font-bold text-[#0D2532] cursor-pointer"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
            <span>Stop</span>
          </button>
        )}
      </div>
    </div>
  );
}
