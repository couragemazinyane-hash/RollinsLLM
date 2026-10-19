export type RollinsMood =
  | 'neutral'
  | 'observing'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'sarcastic'
  | 'analytical'
  | 'alert';

export type MemoryCategory =
  | 'project'
  | 'codebase'
  | 'workflow'
  | 'schedule'
  | 'preference'
  | 'insight';

export interface RollinsMemory {
  id: string;
  category: MemoryCategory;
  key: string;
  value: string;
  confidence: number;
  timestamp: number;
  source: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  mood?: RollinsMood;
  timestamp: number;
  metadata?: {
    latencyMs?: number;
    extractedMemories?: string[];
    codeSnippet?: string;
  };
}

export type FaceMode = 'interactive' | 'heybot-video';

export interface SystemVitals {
  status: 'ONLINE' | 'THINKING' | 'TRANSMITTING' | 'CALIBRATING';
  latencyMs: number;
  memoryNodesCount: number;
  cpuLoad: number;
  audioActive: boolean;
  activeProject?: string;
}
