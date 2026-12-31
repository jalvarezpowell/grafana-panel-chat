import {
  type DataFrame,
  type Field,
  FieldType,
  type PluginExtensionPanelContext,
  dateTime,
  getFieldDisplayName,
  isDateTime,
} from '@grafana/data';
import { getDataSourceSrv, getTemplateSrv } from '@grafana/runtime';
import { panelTitle } from '../panelTitle';

/** Limits that keep the request within the model's context window and its cost under control. */
export const MAX_SAMPLE_ROWS = 40;
export const MAX_FRAMES = 30;
export const MAX_FIELDS = 40;
export const MAX_CONTEXT_CHARS = 60_000;
const MAX_TEXT = 300;

type Cell = string | number | boolean | null;

interface NumericStats {
  values: number;
  nulls: number;
  min: number;
  minAt?: Cell;
  max: number;
  maxAt?: Cell;
  mean: number;
  sum: number;
  first: number;
  last: number;
}

interface FieldSummary {
  name: string;
  type: string;
  unit?: string;
  labels?: Record<string, string>;
  stats?: NumericStats;
}

interface FrameSummary {
  refId?: string;
  name?: string;
  rows: number;
  omittedFields?: number;
  executedQuery?: string;
  notices?: string[];
  fields: FieldSummary[];
  partialSample: boolean;
  sample: Cell[][];
}

export interface PanelSummary {
  panel: { title: string; type: string; dashboard: string };
  timeRange: { from: string; to: string; timeZone: string };
  dataSources: Array<{ name: string; type: string; queries: string[] }>;
  queries: unknown[];
  variables: Array<{ name: string; label?: string; type?: string; value: unknown }>;
  dataState: string;
  errors?: string[];
  totalSeries: number;
  omittedSeries?: number;
  contextTrimmed?: boolean;
  data: FrameSummary[];
}

const clip = (text: string, max = MAX_TEXT) => (text.length > max ? `${text.slice(0, max)}…` : text);

function toCell(value: unknown, type: FieldType): Cell {
  if (value === null || value === undefined) {
    return null;
  }
  if (type === FieldType.time) {
    const time = dateTime(value as number);
    return time.isValid() ? time.toISOString() : String(value);
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  return clip(typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value)));
}

/** Statistics cover every row, even though the model only receives a sample. */
export function numericStats(field: Field, timeField?: Field): NumericStats | undefined {
  let count = 0;
  let sum = 0;
  let min = -1;
  let max = -1;
  let first = -1;
  let last = -1;
  for (let i = 0; i < field.values.length; i++) {
    const value = field.values[i];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      continue;
    }
    count++;
    sum += value;
    first = first === -1 ? i : first;
    last = i;
    min = min === -1 || value < field.values[min] ? i : min;
    max = max === -1 || value > field.values[max] ? i : max;
  }
  if (count === 0) {
    return undefined;
  }
  const at = (index: number) => (timeField ? toCell(timeField.values[index], FieldType.time) : undefined);
  return {
    values: count,
    nulls: field.values.length - count,
    min: field.values[min],
    minAt: at(min),
    max: field.values[max],
    maxAt: at(max),
    mean: sum / count,
    sum,
    first: field.values[first],
    last: field.values[last],
  };
}

/** Evenly spaced indexes that always include the first and the last row. */
export function sampleIndexes(length: number, max: number): number[] {
  if (length <= max) {
    return Array.from({ length }, (_, i) => i);
  }
  if (max <= 1) {
    return max === 1 ? [length - 1] : [];
  }
  return Array.from({ length: max }, (_, i) => Math.round((i * (length - 1)) / (max - 1)));
}

/** Grafana passes a read-only context, but getFieldDisplayName writes a cache to `field.state`. */
const writableFrame = (frame: DataFrame): DataFrame => ({
  ...frame,
  fields: frame.fields.map((field) => ({ ...field, state: undefined })),
});

function summarizeFrame(frame: DataFrame, frames: DataFrame[], maxRows: number): FrameSummary {
  const fields = frame.fields.slice(0, MAX_FIELDS);
  const timeField = frame.fields.find((field) => field.type === FieldType.time);
  const indexes = sampleIndexes(frame.length, maxRows);
  const executed = frame.meta?.executedQueryString;
  const notices = frame.meta?.notices?.map((notice) => clip(notice.text));

  return {
    refId: frame.refId,
    name: frame.name,
    rows: frame.length,
    omittedFields: frame.fields.length - fields.length || undefined,
    executedQuery: executed ? clip(executed, 3000) : undefined,
    notices: notices?.length ? notices : undefined,
    fields: fields.map((field) => ({
      name: getFieldDisplayName(field, frame, frames),
      type: field.type,
      unit: field.config.unit,
      labels: field.labels && Object.keys(field.labels).length ? field.labels : undefined,
      stats: field.type === FieldType.number ? numericStats(field, timeField) : undefined,
    })),
    partialSample: indexes.length < frame.length,
    sample: indexes.map((row) => fields.map((field) => toCell(field.values[row], field.type))),
  };
}

function summarizeDataSources(panel: PluginExtensionPanelContext): PanelSummary['dataSources'] {
  const found = new Map<string, PanelSummary['dataSources'][number]>();
  for (const target of panel.targets ?? []) {
    const ref = target.datasource;
    const settings = getDataSourceSrv().getInstanceSettings(ref, panel.scopedVars);
    const name = settings?.name ?? ref?.uid ?? 'unknown';
    const entry = found.get(name) ?? {
      name,
      type: settings?.type ?? ref?.type ?? 'unknown',
      queries: [],
    };
    entry.queries.push(target.refId);
    found.set(name, entry);
  }
  return [...found.values()];
}

function summarizeVariables(panel: PluginExtensionPanelContext): PanelSummary['variables'] {
  const scoped = panel.scopedVars ?? {};
  const variables = getTemplateSrv()
    .getVariables()
    .filter((variable) => !(variable.name in scoped))
    .map((variable) => {
      const { current } = variable as { current?: { value?: unknown; text?: unknown } };
      return {
        name: variable.name,
        label: variable.label || undefined,
        type: variable.type as string,
        value: current?.value ?? current?.text ?? null,
      };
    });
  // In repeated panels, this panel's own value replaces the dashboard-wide one.
  const repeated = Object.entries(scoped).map(([name, variable]) => ({
    name,
    type: 'value of this repeated panel',
    value: variable?.value ?? null,
  }));
  return [...variables, ...repeated];
}

const rawTime = (value: unknown) => (isDateTime(value) ? value.toISOString() : String(value));

function errorsOf(panel: PluginExtensionPanelContext): string[] {
  // Some data sources still set only `error`.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const errors = panel.data?.errors ?? (panel.data?.error ? [panel.data.error] : []);
  return errors.map((error) => clip(error.message ?? error.data?.message ?? 'Error without details', 1000));
}

export function summarizePanel(panel: PluginExtensionPanelContext): PanelSummary {
  const all = (panel.data?.series ?? []).map(writableFrame);
  const errors = errorsOf(panel);
  const range = panel.data?.timeRange;

  const build = (maxFrames: number, maxRows: number): PanelSummary => {
    const frames = all.slice(0, maxFrames);
    return {
      panel: { title: panelTitle(panel), type: panel.pluginId, dashboard: panel.dashboard.title },
      timeRange: {
        from: rawTime(range?.from ?? panel.timeRange.from),
        to: rawTime(range?.to ?? panel.timeRange.to),
        timeZone: panel.timeZone,
      },
      dataSources: summarizeDataSources(panel),
      queries: panel.targets ?? [],
      variables: summarizeVariables(panel),
      dataState: panel.data?.state ?? 'no data',
      errors: errors.length ? errors : undefined,
      totalSeries: all.length,
      omittedSeries: all.length - frames.length || undefined,
      contextTrimmed: maxFrames < MAX_FRAMES || maxRows < MAX_SAMPLE_ROWS || undefined,
      data: frames.map((frame) => summarizeFrame(frame, all, maxRows)),
    };
  };

  // Drop sample rows first, and whole series only after that.
  const steps: Array<[number, number]> = [
    [MAX_FRAMES, MAX_SAMPLE_ROWS],
    [MAX_FRAMES, 10],
    [MAX_FRAMES, 0],
    [10, 0],
    [3, 0],
  ];
  let summary = build(...steps[0]);
  for (const step of steps.slice(1)) {
    if (JSON.stringify(summary).length <= MAX_CONTEXT_CHARS) {
      break;
    }
    summary = build(...step);
  }
  return summary;
}

/** The exact text sent to the model, which people can review in the chat. */
export function serializeSummary(summary: PanelSummary): string {
  const text = JSON.stringify(summary);
  return text.length > MAX_CONTEXT_CHARS ? `${text.slice(0, MAX_CONTEXT_CHARS)}… [trimmed]` : text;
}
