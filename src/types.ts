export interface Asset {
  id: string;
  file?: File;
  type: 'video' | 'image' | 'audio' | 'text';
  url?: string;
  element?: HTMLVideoElement | HTMLImageElement | HTMLAudioElement;
  duration: number;
  name: string;
}

export interface Transition {
  type: 'none' | 'fade' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'zoom-in' | 'zoom-out';
  duration: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface Marker {
  id: string;
  time: number;
  label?: string;
  color?: string;
}

export interface Layer {
  id: string;
  assetId: string;
  type: 'video' | 'image' | 'audio' | 'text';
  name: string;
  startTime: number;
  duration: number;
  offset: number;
  
  hidden?: boolean;
  muted?: boolean;
  
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  
  // Transitions
  transitionIn?: Transition;
  transitionOut?: Transition;
  
  // Text specific
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  
  chromaKeyEnabled: boolean;
  chromaColor: string; // hex color e.g., #00ff00
  chromaSimilarity: number;
  chromaSmoothness: number;
  
  // Filters
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  vignette: number;
  
  volume: number;
  pan: number;
  noiseReduction: number; // 0 to 1
  autoDucking?: boolean;
  vocalIsolation?: boolean;
  
  playbackRate: number;
  filterPreset: 'none' | 'cinematic' | 'bw' | 'sepia' | 'vintage' | 'warm' | 'cool';
  
  // Audio Analysis
  audioAnalysis?: {
    counts: {
      people: number;
      animals: number;
      vehicles: number;
      other: number;
    };
    events: {
      label: 'people' | 'animals' | 'vehicles' | 'other';
      start: number;
      end: number;
      confidence: number;
    }[];
  };
  mutedSoundCategories?: string[]; // e.g., ['vehicles', 'animals']
}
