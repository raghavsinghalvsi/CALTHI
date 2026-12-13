export interface AIModel {
  id: string;
  label: string;
}

export interface AIResult {
  label: string;
  text: string;
}

export interface DocMeta {
  id: string;
  name: string;
  size: number;
}

export interface StoredDocRecord extends DocMeta {
  type: string;
  blob: Blob;
}

export interface TaskItem {
  name: string;
  done: boolean;
  mins: number;
  remSec: number;
  notes: string;
  aiResults: AIResult[];
  docs: DocMeta[];
}

export interface AppState {
  deadline: string;
  days: Record<string, TaskItem[]>;
}

export interface ActiveTimer {
  date: string;
  idx: number;
  intervalId: number;
}
