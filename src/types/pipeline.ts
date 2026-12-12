export type ViewMode = 'tree' | 'table' | 'raw';

export type SourceViewMode = 'raw' | 'tree' | 'table';

export type PresetType = 'extract' | 'filter' | 'map' | 'reduce' | 'custom';

export interface PathSegment {
  type: 'key' | 'index';
  key?: string;
  index?: number;
}

export interface TransformStep {
  id: string;
  name: string;
  code: string;
  enabled: boolean;
  collapsed: boolean;
  viewMode: ViewMode;
  splitRatio: number; // 0.2 to 0.8 fraction for top editor pane
}

export type DataKind =
  | 'array'
  | 'object'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'undefined'
  | 'error';

export interface DataSummary {
  kind: DataKind;
  count?: number;
  label: string;
  shortLabel: string;
}

export interface StepExecutionResult {
  stepId: string;
  input: unknown;
  output: unknown;
  error: string | null;
  upstreamError: boolean;
  passedThrough: boolean;
  inputSummary: DataSummary;
  outputSummary: DataSummary;
}
