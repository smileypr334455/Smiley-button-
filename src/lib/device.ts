import type {DeviceCapabilities} from '../types';

export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return {
      platform: 'desktop',
      browser: 'other',
      isIOS: false,
      isStandalone: false,
      supportsDisplayMedia: false,
      supportsGetUserMedia: false,
      supportsSpeechRecognition: false,
      supportsMediaRecorder: false,
      supportsSpeechSynthesis: false,
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  // iPadOS 13+ reports Macintosh with touch points
  const isIPad =
    /ipad/.test(uaLower) ||
    (/macintosh/.test(uaLower) && navigator.maxTouchPoints > 1);
  const isIPhone = /iphone|ipod/.test(uaLower) && !isIPad;
  const isAndroid = /android/.test(uaLower);
  const isIOS = isIPad || isIPhone;

  const platform: DeviceCapabilities['platform'] = isIPhone
    ? 'iphone'
    : isIPad
      ? 'ipad'
      : isAndroid
        ? 'android'
        : 'desktop';

  let browser: DeviceCapabilities['browser'] = 'other';
  if (/edg\//.test(uaLower)) browser = 'edge';
  else if (/firefox|fxios/.test(uaLower)) browser = 'firefox';
  else if (/chrome|crios/.test(uaLower)) browser = 'chrome';
  else if (/safari/.test(uaLower)) browser = 'safari';

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as {standalone?: boolean}).standalone === true;

  // On iPhone WebKit, getDisplayMedia is either missing or throws NotSupportedError
  const hasDisplayMediaApi = Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function',
  );
  const supportsDisplayMedia = hasDisplayMediaApi && !isIPhone;

  const supportsGetUserMedia = Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function',
  );

  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const supportsSpeechRecognition = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  const supportsMediaRecorder = typeof MediaRecorder !== 'undefined';
  const supportsSpeechSynthesis =
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  return {
    platform,
    browser,
    isIOS,
    isStandalone,
    supportsDisplayMedia,
    supportsGetUserMedia,
    supportsSpeechRecognition,
    supportsMediaRecorder,
    supportsSpeechSynthesis,
  };
}
