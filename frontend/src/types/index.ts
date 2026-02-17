// Shared TypeScript types for frontend

export interface Well {
  id: number;
  name: string;
  field: string;
  location: string;
  company: string;
  startDepth: number;
  stopDepth: number;
  step: number;
  nullValue: number;
  uploadDate: string;
}

export interface Curve {
  mnemonic: string;
  unit: string;
  description: string;
}

export interface MeasurementData {
  depth: number[];
  curves: {
    [curveName: string]: (number | null)[];
  };
  metadata: {
    startDepth: number;
    endDepth: number;
    pointCount: number;
  };
}

export interface InterpretationRequest {
  curves: string[];
  startDepth: number;
  endDepth: number;
}

export interface InterpretationResponse {
  interpretation: string;
  timestamp: string;
  curvesAnalyzed: string[];
  depthRange: {
    start: number;
    end: number;
  };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatRequest {
  message: string;
  conversationHistory: ChatMessage[];
}

export interface ChatResponse {
  message: string;
  timestamp: string;
  dataUsed?: {
    curves: string[];
    depthRange: {
      start: number;
      end: number;
    };
  };
}

export interface UploadResponse {
  wellId: string;
  wellName: string;
  message: string;
}
