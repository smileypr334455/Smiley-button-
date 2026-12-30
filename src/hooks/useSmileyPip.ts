import {useCallback, useEffect, useRef, useState} from 'react';
import type {Expression} from '../types';

export interface PipStateInput {
  expression: Expression;
  moodLabel: string;
  isSpeaking: boolean;
  isThinking: boolean;
  isListening: boolean;
  latestLine: string;
}

const PIP_IMAGES: Record<Expression, string> = {
  happy: '/smiley/happy.png',
  excited: '/smiley/excited.png',
  idle: '/smiley/idle.png',
  sad: '/smiley/sad.png',
  shocked: '/smiley/shocked.png',
  sigh: '/smiley/sigh.png',
  mad: '/smiley/sigh.png',
};

const HALO_HEX: Record<Expression, string> = {
  happy: '#DFF6FA',
  excited: '#D6F5FA',
  idle: '#E5F4F8',
  sad: '#E4EEF6',
  shocked: '#FFF0E0',
  sigh: '#E8F1F5',
  mad: '#FDE8E8',
};

interface WebkitPipVideo extends HTMLVideoElement {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: 'inline' | 'fullscreen' | 'picture-in-picture') => void;
  webkitPresentationMode?: string;
  autoPictureInPicture?: boolean;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length === maxLines - 1) {
        let rest = word;
        while (ctx.measureText(`${rest}…`).width > maxWidth && rest.length > 1) {
          rest = rest.slice(0, -1);
        }
        lines.push(`${rest}…`);
        return lines;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function useSmileyPip(state: PipStateInput) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<WebkitPipVideo | null>(null);
  const stateRef = useRef<PipStateInput>(state);
  const imagesRef = useRef<Partial<Record<string, HTMLImageElement>>>({});
  const drawTimerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const tickRef = useRef(0);

  const [isPipActive, setIsPipActive] = useState(false);
  const [pipError, setPipError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  stateRef.current = state;

  // Detect browser Picture-in-Picture support (Standard + iOS/iPadOS WebKit)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const probe = document.createElement('video') as WebkitPipVideo;
    const hasStandard =
      Boolean(document.pictureInPictureEnabled) &&
      typeof probe.requestPictureInPicture === 'function';
    const hasWebkit =
      typeof probe.webkitSupportsPresentationMode === 'function' &&
      probe.webkitSupportsPresentationMode('picture-in-picture');
    const canCapture =
      typeof HTMLCanvasElement !== 'undefined' &&
      (typeof HTMLCanvasElement.prototype.captureStream === 'function' ||
        typeof (HTMLCanvasElement.prototype as unknown as {mozCaptureStream?: unknown})
          .mozCaptureStream === 'function');
    setIsSupported((hasStandard || hasWebkit) && canCapture);
  }, []);

  // Preload static PNG expressions so canvas always renders crisp images
  useEffect(() => {
    Object.values(PIP_IMAGES).forEach((src) => {
      if (imagesRef.current[src]) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      imagesRef.current[src] = img;
    });
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    tickRef.current += 1;
    const t = tickRef.current * 0.14;
    const W = canvas.width;
    const H = canvas.height;

    // Warm sky-blue gradient background matching the app
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#DDF2FC');
    grad.addColorStop(1, '#B6E0F8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle soft drifting background circles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.arc(82 + Math.sin(t * 0.4) * 14, 96 + Math.cos(t * 0.35) * 10, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(412 + Math.cos(t * 0.3) * 12, 340 + Math.sin(t * 0.45) * 10, 52, 0, Math.PI * 2);
    ctx.fill();

    // Top status pill bar
    const statusText = s.isThinking
      ? 'Thinking...'
      : s.isSpeaking
        ? 'Speaking'
        : s.isListening
          ? 'Listening'
          : s.moodLabel;
    const dotColor = s.isSpeaking
      ? '#0092AD'
      : s.isListening
        ? '#DC2626'
        : s.isThinking
          ? '#D97706'
          : '#0E8A5D';

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    drawRoundedRect(ctx, 24, 22, W - 48, 50, 25);
    ctx.fill();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(48, 47, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0D2532';
    ctx.font = 'bold 21px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Smiley Buddy', 66, 47);

    ctx.fillStyle = '#4B6B7A';
    ctx.font = '600 17px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(statusText.slice(0, 18), W - 44, 47);

    // Center pulsing ring + circular halo
    const cx = W / 2;
    const cy = 222;
    const baseRadius = 114;
    const pulse = s.isSpeaking
      ? Math.sin(t * 2.2) * 11
      : s.isListening
        ? Math.sin(t * 1.4) * 7
        : Math.sin(t * 0.6) * 3;

    if (s.isSpeaking || s.isListening) {
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius + 16 + pulse, 0, Math.PI * 2);
      ctx.fillStyle = s.isListening
        ? 'rgba(220, 38, 38, 0.16)'
        : 'rgba(0, 146, 173, 0.2)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
    ctx.fillStyle = HALO_HEX[s.expression] || HALO_HEX.happy;
    ctx.fill();
    ctx.lineWidth = s.isSpeaking ? 5 : 3;
    ctx.strokeStyle = s.isSpeaking ? '#0092AD' : s.isListening ? '#DC2626' : 'rgba(255,255,255,0.9)';
    ctx.stroke();

    // Draw Smiley's actual expression PNG cleanly inside the halo
    const imgSrc = PIP_IMAGES[s.expression] || PIP_IMAGES.happy;
    const img = imagesRef.current[imgSrc];
    if (img && img.complete && img.naturalWidth > 0) {
      const size = 204;
      const bobY = s.isSpeaking ? Math.sin(t * 2.2) * 4 : Math.sin(t * 0.7) * 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius - 6, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, cx - size / 2, cy - size / 2 + bobY, size, size);
      ctx.restore();
    } else {
      // Clean blue circle fallback before image finishes loading
      ctx.fillStyle = '#0CA4FD';
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0D2532';
      ctx.beginPath();
      ctx.arc(cx - 24, cy - 12, 9, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy - 12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0D2532';
      ctx.arc(cx, cy + 6, 32, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }

    // Bottom caption bubble showing Smiley's latest line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    drawRoundedRect(ctx, 22, 368, W - 44, 88, 22);
    ctx.fill();

    ctx.fillStyle = '#0D2532';
    ctx.font = 'bold 20px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const caption = wrapLines(ctx, s.latestLine || "Hey! I'm Smiley Buddy!", W - 88, 2);
    if (caption.length === 1) {
      ctx.fillText(caption[0], W / 2, 412);
    } else {
      ctx.fillText(caption[0], W / 2, 398);
      ctx.fillText(caption[1], W / 2, 426);
    }
  }, []);

  const stopDrawLoop = useCallback(() => {
    if (drawTimerRef.current !== null) {
      clearInterval(drawTimerRef.current);
      drawTimerRef.current = null;
    }
  }, []);

  const startDrawLoop = useCallback(() => {
    stopDrawLoop();
    drawFrame();
    // Use setInterval instead of requestAnimationFrame so frames keep updating when tab is hidden
    drawTimerRef.current = window.setInterval(drawFrame, 120);
  }, [drawFrame, stopDrawLoop]);

  const listenersAttachedRef = useRef(false);

  const ensureVideoListeners = useCallback(
    (video: WebkitPipVideo) => {
      if (listenersAttachedRef.current) return;
      listenersAttachedRef.current = true;
      const onEnter = () => {
        setIsPipActive(true);
        setPipError(null);
        startDrawLoop();
      };
      const onLeave = () => {
        setIsPipActive(false);
        stopDrawLoop();
      };
      const onWebkitMode = () => {
        if (video.webkitPresentationMode === 'picture-in-picture') {
          onEnter();
        } else {
          onLeave();
        }
      };
      video.addEventListener('enterpictureinpicture', onEnter);
      video.addEventListener('leavepictureinpicture', onLeave);
      video.addEventListener('webkitpresentationmodechanged', onWebkitMode);
    },
    [startDrawLoop, stopDrawLoop],
  );

  const prewarmStream = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return false;
    ensureVideoListeners(video);

    drawFrame();
    if (!streamRef.current) {
      const capture =
        canvas.captureStream?.bind(canvas) ||
        (canvas as unknown as {mozCaptureStream?: (fps?: number) => MediaStream})
          .mozCaptureStream?.bind(canvas);
      if (!capture) return false;
      streamRef.current = capture(15);
    }
    if (video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
    }
    video.muted = true;
    video.playsInline = true;
    video.autoPictureInPicture = true;
    video.setAttribute('webkit-playsinline', 'true');
    return true;
  }, [drawFrame, ensureVideoListeners]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopDrawLoop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [stopDrawLoop]);

  const togglePip = useCallback(async () => {
    setPipError(null);
    const video = videoRef.current;
    if (!canvasRef.current || !video) {
      setPipError('Float window is still loading—tap again in a second!');
      return;
    }

    // Exit PiP if already floating
    if (isPipActive) {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else if (typeof video.webkitSetPresentationMode === 'function') {
          video.webkitSetPresentationMode('inline');
        }
      } catch {
        // Ignore
      }
      setIsPipActive(false);
      stopDrawLoop();
      return;
    }

    const ready = prewarmStream();
    if (!ready) {
      setPipError(
        'Floating window is not supported on this browser. Try Safari on iPhone/iPad (16+) or Chrome/Edge!',
      );
      return;
    }

    startDrawLoop();

    // CRITICAL for iOS/iPadOS Safari: trigger play() and webkitSetPresentationMode()
    // SYNCHRONOUSLY inside the tap without an await in between, or Safari drops the user gesture!
    if (typeof video.webkitSetPresentationMode === 'function') {
      try {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
        video.webkitSetPresentationMode('picture-in-picture');
        setIsPipActive(true);
        return;
      } catch {
        // Fall through to standard PiP attempt below
      }
    }

    if (typeof video.requestPictureInPicture === 'function' && document.pictureInPictureEnabled) {
      try {
        await video.play();
        await video.requestPictureInPicture();
        setIsPipActive(true);
        return;
      } catch {
        stopDrawLoop();
        setPipError(
          'Could not pop out the floating window. On iPhone/iPad, open in Safari (not inside another app) and tap Float again.',
        );
        return;
      }
    }

    stopDrawLoop();
    setPipError(
      'Floating window is not supported on this browser. Try Safari on iPhone/iPad (16+) or Chrome/Edge!',
    );
  }, [isPipActive, prewarmStream, startDrawLoop, stopDrawLoop]);

  return {
    canvasRef,
    videoRef,
    isPipActive,
    isPipSupported: isSupported,
    pipError,
    prewarmStream,
    togglePip,
  };
}
