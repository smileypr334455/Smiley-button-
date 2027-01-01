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

export type AppTab = 'hangout' | 'community' | 'play' | 'shop' | 'screen' | 'memory' | 'device';

export type BodyMotion =
  | ''
  | 'wave_big'
  | 'cheer_jump'
  | 'think_chin'
  | 'lean_peek'
  | 'spin_flip'
  | 'shrug'
  | 'roast_point'
  | 'facepalm'
  | 'stretch_reach'
  | 'silly_wiggle'
  | 'sleep_curl'
  | 'proud_pose'
  | 'startle_jump'
  | 'curious_tilt'
  | 'bounce_groove'
  | 'salute'
  | 'cross_arms'
  | 'peekaboo';

export interface CustomAccessoryStroke {
  id: string;
  color: string;
  thickness: number;
  filled?: boolean;
  fillColor?: string;
  springRise?: number;
  extrudeHeight?: number;
  surfaceLocked?: boolean;
  noOutline?: boolean;
  /** 3D points in local accessory space: [x, y, z] where x/z lie on the top-down work plane and y rises upward like a spring! */
  points: Array<[number, number, number]>;
}

export interface CustomAccessory {
  id: string;
  name: string;
  createdAt: number;
  strokes: CustomAccessoryStroke[];
  noOutline?: boolean;
  /** Placement offset relative to Smiley's body center (radius ~0.92). */
  offset: [number, number, number];
  /** Euler rotation in radians [rx, ry, rz]. */
  rotation: [number, number, number];
  scale: number;
}

export interface UserProfile {
  id: string;
  username: string;
  birthYear: number;
  age: number;
  ageGroup: 'little-kid' | 'kid' | 'tween' | 'teen-plus' | string;
  isGuest?: boolean;
  guestExpiresAt?: number;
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
  voiceMode: 'boy' | 'girl';
  sfxEnabled: boolean;
  voicePresetId?: string;
  voicePitch?: number;
  voiceSpeed?: number;
  voiceStyleNote?: string;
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
  customAccessories: CustomAccessory[];
  equippedCustomAccessoryId: string | null;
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

export type CommunityStatus = 'chatting' | 'sleepy' | 'waving' | 'grooving' | 'rootbeer';

export interface CommunityMember {
  userId: string;
  username: string;
  buddyName: string;
  buddyColor: string;
  voicePresetId?: string;
  customAccessory: CustomAccessory | null;
  wingIndex: number;
  x: number;
  z: number;
  yaw: number;
  status: CommunityStatus;
  expression: Expression;
  online: boolean;
  lastBubble?: {text: string; at: number};
  lastSeenAt: number;
}

export interface CommunityMessage {
  id: string;
  wingIndex: number;
  fromUserId: string;
  fromBuddyName: string;
  fromUsername: string;
  fromColor: string;
  text: string;
  timestamp: number;
  kind: 'chat' | 'smiley_talk' | 'system';
  toUserId?: string;
  toBuddyName?: string;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromBuddyName: string;
  toUserId: string;
  createdAt: number;
}

export interface FriendSummary {
  userId: string;
  username: string;
  buddyName: string;
  buddyColor: string;
  online: boolean;
  wingIndex: number | null;
}

export interface CoopInvite {
  id: string;
  roomId: string;
  fromUserId: string;
  fromUsername: string;
  fromBuddyName: string;
  fromBuddyColor: string;
  fromAvatar: 'boy' | 'girl';
  fromAccessory: CustomAccessory | null;
  toUserId: string;
  createdAt: number;
}

export interface CoopPose {
  userId: string;
  username: string;
  buddyName: string;
  buddyColor: string;
  playerAvatar: 'boy' | 'girl';
  customAccessory: CustomAccessory | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  bx: number;
  by: number;
  bz: number;
  byaw: number;
  pingText?: string;
  pingAt?: number;
}

