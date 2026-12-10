export type StudioStage = 1 | 2 | 3 | 4 | 5;

export type TracePhase = 'init' | 'tool' | 'thinking' | 'loop' | 'validate' | 'done' | 'error';

export interface VerboseTraceEvent {
  id: string;
  ts: string;
  phase: TracePhase;
  title: string;
  detail: string;
  toolName?: string;
  iteration?: number;
  score?: number;
  durationMs?: number;
}

export interface GrillOption {
  label: string;
  detail: string;
}

export interface GrillQuestion {
  id: string;
  topic?: string;
  label?: string;
  question: string;
  rationale?: string;
  impactArea?: string;
  recommendedOption: string;
  options?: GrillOption[];
  suggestedAnswers?: string[];
  placeholder?: string;
}

export interface StackSelection {
  frontend: string;
  backend: string;
  database: string;
  auth: string;
  deploy: string;
  mobile?: string;
}

export interface BundleFile {
  key?: string;
  path: string;
  name: string;
  language?: string;
  type?: string;
  category: string;
  content: string;
  validationStatus?: 'pass' | 'warn' | 'fail';
}

export interface QualityReport {
  score: number;
  passed: boolean;
  issues: string[];
  strengths: string[];
}

export interface FloorplanGraph {
  nodes: Array<{
    id: string;
    type: string;
    label: string;
    tech: string;
    port?: number;
    role: string;
    endpoints: string[];
  }>;
  edges: Array<{ id: string; source: string; target: string; label: string }>;
}

export interface StudioTask {
  id: string;
  phase: string;
  title: string;
  done: boolean;
}

export interface HostedPreviewInfo {
  id: string;
  slug: string;
  projectName: string;
  previewPath: string;
  previewUrl: string;
  sizeBytes: number;
  status: string;
  expiresAt: string;
}

export interface CloudPackSummary {
  id: string;
  workspaceId: string;
  projectName: string;
  oneLiner: string;
  mode: string;
  idea: string;
  preferences?: string | null;
  fileCount?: number;
  createdAt: string | Date;
  updatedAt: string | Date;
}
