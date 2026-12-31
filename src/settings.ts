import { getBackendSrv } from '@grafana/runtime';
import { lastValueFrom } from 'rxjs';
import pluginJson from './plugin.json';

const SETTINGS_URL = `/api/plugins/${pluginJson.id}/settings`;

export const MAX_PROMPT_LENGTH = 10_000;
export const MAX_SUGGESTIONS = 8;

/** Stored in the plugin's jsonData for the whole organization. A missing value means "use the default". */
export interface AppSettings {
  systemPrompt?: string;
  suggestions?: string[];
}

interface PluginSettings {
  enabled: boolean;
  pinned: boolean;
  jsonData?: Record<string, unknown> | null;
}

async function request<T>(method: 'GET' | 'POST', data?: unknown): Promise<T> {
  const response = await lastValueFrom(
    getBackendSrv().fetch<T>({ url: SETTINGS_URL, method, data, showErrorAlert: false, showSuccessAlert: false })
  );
  return response.data;
}

/** One question per line. Blank lines and duplicates are dropped. */
export function parseSuggestions(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    ),
  ];
}

export async function loadSettings(): Promise<AppSettings> {
  const { jsonData } = await request<PluginSettings>('GET');
  const { systemPrompt, suggestions } = jsonData ?? {};
  const questions = Array.isArray(suggestions)
    ? suggestions.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];
  return {
    systemPrompt: typeof systemPrompt === 'string' && systemPrompt.trim() ? systemPrompt : undefined,
    suggestions: questions.length ? questions : undefined,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  // Read again before writing: Grafana replaces the whole jsonData, and `enabled` must keep its value.
  const { enabled, pinned, jsonData } = await request<PluginSettings>('GET');
  // Defaults are stored as empty values: Grafana ignores an empty jsonData and would keep the previous one.
  const { systemPrompt = '', suggestions = [] } = settings;
  await request('POST', { enabled, pinned, jsonData: { ...jsonData, systemPrompt, suggestions } });
}
