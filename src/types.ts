export type Expression =
  | 'happy'
  | 'excited'
  | 'idle'
  | 'sad'
  | 'shocked'
  | 'sigh'
  | 'mad';

export type SfxType =
  | 'none'
  | 'boing'
  | 'scream'
  | 'cry'
  | 'sigh'
  | 'cheer'
  | 'grump'
  | 'gasp';

export type AppTab = 'hangout' | 'play' | 'shop' | 'screen' | 'memory' | 'device';

export interface UserProfile {
  id: string;
  username: string;
  birthYear: number;
  age: number;
  ageGroup: 'little-kid' | 'kid' | 'tween' | 'teen-plus' | string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'bloop';
  text: string;
  timestamp: string;
  expression?: Expression;
  sfx?: SfxType;
  speechStyle?: string;
  didDisagree?: boolean;
  didObviousLie?: boolean;
  imagePreview?: string;
  source?: 'chat' | 'voice' | 'screen' | 'camera' | 'upload';
}

export interface ScreenObservation {
  id: string;
  timestamp: string;
  isoTime: string;
  source: 'screen' | 'camera' | 'upload';
  summary: string;
  reaction: string;
  expression: Expression;
  thumbnail?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  note?: string;
  timestamp: string;
}

export interface VoiceSettings {
  autoSpeak: boolean;
  voiceMode: 'ai' | 'cartoon' | 'buddy' | 'browser';
  sfxEnabled: boolean;
  browserPitch: number;
  browserRate: number;
}

export interface CompanionState {
  messages: ChatMessage[];
  observations: ScreenObservation[];
  activities: ActivityItem[];
  personalityTraits: string[];
  memoryFacts: string[];
  currentMood: string;
  currentExpression: Expression;
  currentActivity: string;
  voiceSettings: VoiceSettings;
  buddyName: string;
  buddyColor: string;
  coins: number;
  ownedHats: string[];
  equippedHat: string;
  ownedThemes: string[];
  equippedTheme: string;
  streakCount: number;
  lastCheckInDate: string;
  unlockedJokes: string[];
  highScoreWaffles: number;
  highScoreWins: number;
  playerAvatar: 'boy' | 'girl';
  roomItems: PlacedRoomItem[];
}

export type RoomFurnitureKind =
  | 'bookshelf'
  | 'shelf_large'
  | 'shelf_small'
  | 'couch'
  | 'chair'
  | 'table'
  | 'rug'
  | 'plant'
  | 'lamp'
  | 'nightstand'
  | 'bed';

export interface PlacedRoomItem {
  id: string;
  kind: RoomFurnitureKind;
  x: number;
  z: number;
  rotY: number;
}

export interface DeviceCapabilities {
  platform: 'iphone' | 'ipad' | 'desktop' | 'android';
  browser: 'safari' | 'chrome' | 'firefox' | 'edge' | 'other';
  isIOS: boolean;
  isStandalone: boolean;
  supportsDisplayMedia: boolean;
  supportsGetUserMedia: boolean;
  supportsSpeechRecognition: boolean;
  supportsMediaRecorder: boolean;
  supportsSpeechSynthesis: boolean;
}
