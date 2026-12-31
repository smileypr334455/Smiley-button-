import {useCallback, useEffect, useRef, useState} from 'react';
import type {Expression} from '../types';
import {getHatById} from '../lib/catalog';

export interface PipStateInput {
  expression: Expression;
  moodLabel: string;
  isSpeaking: boolean;
  isThinking: boolean;
  isListening: boolean;
  latestLine: string;
  buddyName?: string;
  buddyColor?: string;
  equippedHat?: string;
  /** Draws the LIVE 3D Smiley directly into the PiP canvas so Float shows the real 3D character! */
  draw3DFrame?: (ctx: CanvasRenderingContext2D, width: number, height: number) => boolean;
}

interface WebkitPipVideo extends HTMLVideoElement {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: 'inline' | 'fullscreen' | 'picture-in-picture') => void;
  webkitPresentationMode?: string;
  autoPictureInPicture?: boolean;
}

type MaybeDocPipWindow = {
  documentPictureInPicture?: {
    requestWindow: (opts?: {width?: number; height?: number}) => Promise<Window>;
    window: Window | null;
  };
};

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
  const lastFrameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawTimerRef = useRef<number | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const docPipWinRef = useRef<Window | null>(null);
  const docPipCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const keepAliveCtxRef = useRef<AudioContext | null>(null);
  const tickRef = useRef(0);

  const [isPipActive, setIsPipActive] = useState(false);
  const [isInAppFloat, setIsInAppFloat] = useState(false);
  const [pipError, setPipError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  const verifyTimerRef = useRef<number | null>(null);

  stateRef.current = state;

  // Detect browser Picture-in-Picture support (Standard + iOS/iPadOS WebKit + Document PiP)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasDocPip = Boolean(
      (window as unknown as MaybeDocPipWindow).documentPictureInPicture?.requestWindow,
    );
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
    setIsSupported(hasDocPip || ((hasStandard || hasWebkit) && canCapture));
  }, []);

  /** Render the LIVE 3D Smiley scene (or last cached frame while backgrounded) with crisp chrome. */
  const renderLive3DToCanvas = useCallback((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;
    tickRef.current += 1;
    const W = canvas.width;
    const H = canvas.height;

    if (!lastFrameCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      lastFrameCanvasRef.current = off;
    }
    const cache = lastFrameCanvasRef.current;
    const cacheCtx = cache.getContext('2d');

    // 1. Capture live 3D frame when foregrounded (and cache it so OS PiP never turns black when hidden!)
    let drewFresh = false;
    if (cacheCtx && document.visibilityState !== 'hidden') {
      try {
        drewFresh = s.draw3DFrame?.(cacheCtx, cache.width, cache.height) ?? false;
      } catch {
        drewFresh = false;
      }
    }
    if (drewFresh || (cache.width > 0 && cache.height > 0)) {
      const drift = Math.sin(tickRef.current * 0.14) * (s.isSpeaking ? 3.5 : 1.5);
      const scale = s.isSpeaking ? 1.02 + Math.abs(Math.sin(tickRef.current * 0.25)) * 0.02 : 1.0;
      ctx.save();
      ctx.fillStyle = '#9AD7FA';
      ctx.fillRect(0, 0, W, H);
      ctx.translate(W / 2, H / 2 + drift);
      ctx.scale(scale, scale);
      ctx.drawImage(cache, -W / 2, -H / 2, W, H);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#9AD7FA');
      grad.addColorStop(1, '#D8F1FD');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = s.buddyColor || '#0CA4FD';
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.44, Math.min(W, H) * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Crisp floating name + live status bar at top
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

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    drawRoundedRect(ctx, 18, 16, W - 36, 44, 22);
    ctx.fill();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(40, 38, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0D2532';
    ctx.font = 'bold 19px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(s.buddyName || 'Smiley Buddy', 56, 38);

    ctx.fillStyle = '#4B6B7A';
    ctx.font = '600 15px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(statusText.slice(0, 18), W - 36, 38);

    // 3. Clean caption bubble at bottom showing latest line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    drawRoundedRect(ctx, 16, H - 96, W - 32, 80, 20);
    ctx.fill();

    ctx.fillStyle = '#0D2532';
    ctx.font = 'bold 18px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const caption = wrapLines(ctx, s.latestLine || "Hey! I'm Smiley Buddy!", W - 72, 2);
    if (caption.length === 1) {
      ctx.fillText(caption[0], W / 2, H - 56);
    } else {
      ctx.fillText(caption[0], W / 2, H - 69);
      ctx.fillText(caption[1], W / 2, H - 43);
    }
  }, []);

  const drawFrame = useCallback(() => {
    if (canvasRef.current) {
      renderLive3DToCanvas(canvasRef.current);
    }
    if (docPipCanvasRef.current) {
      renderLive3DToCanvas(docPipCanvasRef.current);
    }
  }, [renderLive3DToCanvas]);

  const stopDrawLoop = useCallback(() => {
    if (drawTimerRef.current !== null) {
      clearInterval(drawTimerRef.current);
      drawTimerRef.current = null;
    }
    if (workerRef.current) {
      try {
        workerRef.current.terminate();
      } catch {
        // Ignore
      }
      workerRef.current = null;
    }
  }, []);

  const startDrawLoop = useCallback(() => {
    stopDrawLoop();
    drawFrame();
    // Use an unthrottled Web Worker timer so OS Picture-in-Picture stays alive when you LEAVE the app!
    try {
      const code = 'let t=setInterval(()=>postMessage(0),42);onmessage=()=>clearInterval(t);';
      const url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}));
      const w = new Worker(url);
      w.onmessage = () => drawFrame();
      URL.revokeObjectURL(url);
      workerRef.current = w;
    } catch {
      drawTimerRef.current = window.setInterval(drawFrame, 42);
    }
  }, [drawFrame, stopDrawLoop]);

  // Keep OS MediaSession alive & pump fresh frame immediately when tab visibility changes
  useEffect(() => {
    const onVis = () => {
      if (isPipActive) {
        drawFrame();
        if ('mediaSession' in navigator) {
          try {
            navigator.mediaSession.playbackState = 'playing';
          } catch {
            // Ignore
          }
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [drawFrame, isPipActive]);

  const listenersAttachedRef = useRef(false);

  const ensureVideoListeners = useCallback(
    (video: WebkitPipVideo) => {
      if (listenersAttachedRef.current) return;
      listenersAttachedRef.current = true;
      const onEnter = () => {
        if (verifyTimerRef.current !== null) {
          clearTimeout(verifyTimerRef.current);
          verifyTimerRef.current = null;
        }
        setIsPipActive(true);
        setIsInAppFloat(false);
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
      const stream = capture(24);
      // Attach a near-silent audio track so iOS/iPadOS Safari keeps OS PiP floating when leaving the app!
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (Ctx && !keepAliveCtxRef.current) {
          const actx = new Ctx();
          const osc = actx.createOscillator();
          const gain = actx.createGain();
          gain.gain.value = 0.0001;
          const dest = actx.createMediaStreamDestination();
          osc.connect(gain).connect(dest);
          osc.start();
          keepAliveCtxRef.current = actx;
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        }
      } catch {
        // Silent audio track optional on browsers that don't need it
      }
      streamRef.current = stream;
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
      if (verifyTimerRef.current !== null) {
        clearTimeout(verifyTimerRef.current);
        verifyTimerRef.current = null;
      }
      stopDrawLoop();
      if (docPipWinRef.current) {
        try {
          docPipWinRef.current.close();
        } catch {
          // Ignore
        }
        docPipWinRef.current = null;
        docPipCanvasRef.current = null;
      }
      if (keepAliveCtxRef.current) {
        try {
          keepAliveCtxRef.current.close();
        } catch {
          // Ignore
        }
        keepAliveCtxRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [stopDrawLoop]);

  const closeFloat = useCallback(async () => {
    if (verifyTimerRef.current !== null) {
      clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
    if (docPipWinRef.current) {
      try {
        docPipWinRef.current.close();
      } catch {
        // Ignore
      }
      docPipWinRef.current = null;
      docPipCanvasRef.current = null;
    }
    const video = videoRef.current;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (video && typeof video.webkitSetPresentationMode === 'function') {
        if (video.webkitPresentationMode === 'picture-in-picture') {
          video.webkitSetPresentationMode('inline');
        }
      }
    } catch {
      // Ignore
    }
    setIsPipActive(false);
    setIsInAppFloat(false);
    stopDrawLoop();
  }, [stopDrawLoop]);

  const togglePip = useCallback(async () => {
    setPipError(null);

    if (isPipActive || isInAppFloat) {
      await closeFloat();
      return;
    }

    const video = videoRef.current;
    if (canvasRef.current && video) {
      const ready = prewarmStream();
      if (ready) {
        startDrawLoop();

        // 1. PRIORITY: Native iOS/iPadOS Safari OS Picture-in-Picture (floats over Home Screen & ALL apps!)
        if (typeof video.webkitSetPresentationMode === 'function') {
          try {
            const p = video.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
            video.webkitSetPresentationMode('picture-in-picture');

            if (verifyTimerRef.current !== null) clearTimeout(verifyTimerRef.current);
            verifyTimerRef.current = window.setTimeout(() => {
              verifyTimerRef.current = null;
              if (video.webkitPresentationMode === 'picture-in-picture') {
                setIsPipActive(true);
              } else {
                stopDrawLoop();
                setIsPipActive(false);
                setIsInAppFloat(true);
                setPipError(
                  'To keep Smiley floating over other apps, open the app directly in Safari (not inside a preview frame).',
                );
              }
            }, 650);
            return;
          } catch {
            // Fall through
          }
        }

        // 2. PRIORITY: Native OS video Picture-in-Picture (stays floating across tabs & ALL desktop apps!)
        if (typeof video.requestPictureInPicture === 'function' && document.pictureInPictureEnabled) {
          try {
            await video.play();
            await video.requestPictureInPicture();
            if (document.pictureInPictureElement === video) {
              setIsPipActive(true);
              return;
            }
          } catch {
            // Fall through to Document PiP
          }
        }
      }
    }

    // 3. Fallback: Document Picture-in-Picture (always-on-top mini window on Chrome/Edge)
    const docPip = (window as unknown as MaybeDocPipWindow).documentPictureInPicture;
    if (docPip?.requestWindow) {
      try {
        const pipWin = await docPip.requestWindow({width: 340, height: 340});
        docPipWinRef.current = pipWin;
        pipWin.document.title = stateRef.current.buddyName || 'Smiley Buddy';
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.padding = '0';
        pipWin.document.body.style.overflow = 'hidden';
        pipWin.document.body.style.background = '#9AD7FA';
        const c = pipWin.document.createElement('canvas');
        c.width = 480;
        c.height = 480;
        c.style.width = '100vw';
        c.style.height = '100vh';
        c.style.display = 'block';
        pipWin.document.body.appendChild(c);
        docPipCanvasRef.current = c;
        pipWin.addEventListener('pagehide', () => {
          docPipWinRef.current = null;
          docPipCanvasRef.current = null;
          setIsPipActive(false);
          stopDrawLoop();
        });
        setIsPipActive(true);
        setIsInAppFloat(false);
        startDrawLoop();
        return;
      } catch {
        // Blocked by iframe sandbox -> fall through to in-app 3D float
      }
    }

    stopDrawLoop();
    setIsInAppFloat(true);
    setPipError(
      'System floating outside the app is blocked inside preview frames — open the app URL directly in Chrome or Safari to float over other apps!',
    );
  }, [closeFloat, isInAppFloat, isPipActive, prewarmStream, startDrawLoop, stopDrawLoop]);

  return {
    canvasRef,
    videoRef,
    isPipActive: isPipActive || isInAppFloat,
    isNativePip: isPipActive,
    isInAppFloat,
    isPipSupported: isSupported,
    pipError,
    prewarmStream,
    closeFloat,
    togglePip,
  };
}
