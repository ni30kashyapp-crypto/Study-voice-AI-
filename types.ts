
export enum SessionStatus {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  ERROR = 'ERROR'
}

export enum StudyMode {
  STANDARD = 'STANDARD',
  EXAM = 'EXAM',
  DEEP = 'DEEP'
}

export interface TranscriptionEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface FileData {
  name: string;
  content: string;
  type: string;
}
