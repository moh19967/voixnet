// types.ts

// Available prebuilt voices from Gemini
export enum VoiceName {
  Puck = 'Puck',
  Charon = 'Charon',
  Kore = 'Kore',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr',
}

export type Dialect = 'msa' | 'dz' | 'eg' | 'sa' | 'lb';

export type Tone = 'standard' | 'news' | 'education' | 'story' | 'sardi';

export type Language = 'ar' | 'en' | 'fr';

export type Quality = 'standard' | 'enhanced';

export interface VoiceSettings {
  voiceName: VoiceName;
  language: Language;
  dialect: Dialect; // Only used if language is 'ar'
  tone: Tone;
  quality: Quality;
  speed: number; // 0.5 to 2.0
  pitch: number; // -10 to 10
  volume: number;
}

export interface AudioRecord {
  id: string;
  text: string;
  date: string;
  duration?: number;
  settings: VoiceSettings;
  blob?: Blob; // In a real backend, this would be a URL path
}

export interface UserProfile {
  name: string;
  email: string;
  subscriptionPlan: 'free' | 'pro' | 'enterprise';
  creditsUsed: number;
  creditsLimit: number;
}

// Backend Simulation Types
export interface DatabaseSchema {
  history: AudioRecord[];
  favorites: string[]; // IDs of favorite records
  user: UserProfile;
}