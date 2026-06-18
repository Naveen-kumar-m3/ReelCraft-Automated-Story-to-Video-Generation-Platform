export interface SceneData {
  scene_number: number;
  title: string;
  description: string;
  image_prompt: string;
  video_prompt: string;
  sfx_prompt: string;
  emotional_beat: string;
}

export interface CharacterRef {
  name: string;
  physical_description: string;
  clothing: string;
  distinctive_features: string;
}

export interface ParsedStory {
  polished_narrative: string;
  genre: string;
  setting: string;
  music_prompt: string;
  characters: CharacterRef[];
  scenes: SceneData[];
  character_consistency_anchor: string;
}

export interface GeneratedImage {
  scene_number: number;
  title: string;
  data_url: string | null;
  prompt_used: string;
  status: 'pending' | 'success' | 'failed';
  error?: string;
}

export interface GeneratedVideo {
  scene_number: number;
  title: string;
  video_url: string | null;
  model_used: string;
  status: 'pending' | 'success' | 'failed' | 'skipped';
  error?: string;
}

export interface GeneratedAudio {
  scene_number?: number;
  type: 'music' | 'sfx';
  audio_url: string | null;
  status: 'pending' | 'success' | 'failed' | 'skipped';
  error?: string;
}

export type PipelineStage =
  | 'idle'
  | 'parsing'
  | 'generating_images'
  | 'paused_for_approval'
  | 'generating_videos'
  | 'generating_audio'
  | 'merging'
  | 'complete'
  | 'error';
