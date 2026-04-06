
export enum ContentType {
  FASHION = 'Fashion',
  FB = 'F&B',
  HOME_LIVING = 'Home Living',
  BEAUTY = 'Beauty & Personal Care',
  TECH = 'Consumer Electronics'
}

export enum AppMode {
  YUGISHI = 'Yugishi', // The original Campaign mode
  ANIMATION = 'Animation' // The new Animation mode
}

export enum AnimationStyle {
  THREE_D = "3D Animation (Pixar Style)",
  HYPERREALISTIC = "Hyperrealistic",
  TWO_COLOR = "Two-Color Cartoon",
  ROBLOX = "Roblox Style",
  ANIME = "Japanese Anime",
  CLAY = "Claymation"
}

export enum AnimationLanguage {
  INDONESIA = "Bahasa Indonesia",
  MALAY = "Bahasa Melayu",
  ENGLISH = "English",
  CHINESE = "Chinese (Mandarin)",
  HINDI = "Hindi",
  JAPANESE = "Japanese"
}

export enum AnimationAudience {
  TODDLER = "Balita (< 3 Tahun)",
  PRESCHOOL = "Anak-anak (3-5 Tahun)",
  KIDS = "Anak Sekolah (6-12 Tahun)",
  TEEN = "Remaja",
  ADULT = "Dewasa"
}

// --- Yugishi Types ---
export interface StoryScene {
  id: number;
  sceneTitle: string;
  visualDescription: string;
  marketingCopy: string;
  hashtags: string[];
  generatedImageUrl?: string;
  isGeneratingImage: boolean;
  generatedVideoUrl?: string;
  isGeneratingVideo: boolean;
  // Audio support
  audioData?: string;
  isGeneratingAudio: boolean;
}

// --- Animation Types ---
export interface AnimationScene {
  id: number;
  sceneNumber: number;
  script: string; // The dialogue or narration
  visualPrompt: string; // English for generation
  visualPromptID: string; // Indonesian for display/copy
  
  // Images
  landscapeImageUrl?: string; // 16:9
  portraitImageUrl?: string; // 9:16
  
  // Videos
  landscapeVideoUrl?: string;
  portraitVideoUrl?: string;
  
  // Audio
  audioData?: string; // Base64 audio
  
  // States
  isGeneratingVisuals: boolean;
  isGeneratingAudio: boolean;
  isGeneratingLandscapeVideo: boolean;
  isGeneratingPortraitVideo: boolean;
}

export interface CharacterReference {
  id: string;
  type: 'image' | 'text';
  image: string; // base64 if type is image
  description: string; // text if type is text
}

export interface AppState {
  // Global
  mode: AppMode;
  
  // Yugishi State
  productName: string;
  targetAudience: string;
  contentType: ContentType;
  productImage: string | null;
  modelImage: string | null;
  bgImage: string | null;
  bgDescription: string;
  yugishiAdditionalBrief: string; // New: Additional scenarios/description
  yugishiIncludeVO: boolean; // New: VO Checkbox
  yugishiIncludeBGM: boolean; // New: BGM Checkbox
  scenes: StoryScene[];
  
  // Animation State
  animationTitle: string;
  animationPlot: string;
  animationStyle: AnimationStyle;
  animationLanguage: AnimationLanguage;
  animationAudience: AnimationAudience;
  includeBGM: boolean;
  includeVO: boolean;
  characters: CharacterReference[];
  animationScenes: AnimationScene[];
  
  // Status
  isGeneratingStory: boolean;
  error: string | null;
}

export interface GeneratedStoryResponse {
  scenes: {
    sceneTitle: string;
    visualDescription: string;
    marketingCopy: string;
    hashtags: string[];
  }[];
}

export interface GeneratedAnimationResponse {
  scenes: {
    script: string;
    visualPrompt: string;
    visualPromptID: string;
  }[];
}
