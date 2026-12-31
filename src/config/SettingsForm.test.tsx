import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { of, throwError } from 'rxjs';
import { DEFAULT_SYSTEM_PROMPT } from '../chat/assistant';
import { MAX_SUGGESTIONS } from '../settings';
import { SettingsForm } from './SettingsForm';

const mockFetch = jest.fn();

jest.mock('@grafana/llm', () => ({ llm: { Model: {} } }));
jest.mock('@grafana/runtime', () => ({ config: {}, getBackendSrv: () => ({ fetch: mockFetch }) }));

let stored: Record<string, unknown>;
const posted = () => mockFetch.mock.calls.map(([request]) => request).filter((request) => request.method === 'POST');
const prompt = () => screen.findByRole('textbox', { name: /System prompt/ });
const questions = () => screen.findByRole('textbox', { name: /Suggested questions/ });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  stored = {};
  mockFetch.mockReset().mockImplementation(({ method, data }) => {
    if (method === 'POST') {
      stored = JSON.parse(JSON.stringify(data.jsonData));
    }
    return of({ data: { enabled: true, pinned: false, jsonData: stored } });
  });
});

it('saves the edited prompt and questions without touching other settings', async () => {
  stored = { other: 1 };
  render(<SettingsForm />);

  expect(await prompt()).toHaveValue(DEFAULT_SYSTEM_PROMPT);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  fireEvent.change(await prompt(), { target: { value: 'My prompt' } });
  fireEvent.change(await questions(), { target: { value: '¿Uno?\n\n ¿Dos? \n¿Uno?' } });
  save();

  expect(await screen.findByText(/Settings saved/)).toBeInTheDocument();
  expect(posted()[0].data).toMatchObject({ enabled: true, pinned: false });
  expect(stored).toEqual({ other: 1, systemPrompt: 'My prompt', suggestions: ['¿Uno?', '¿Dos?'] });
});

it('restoring the originals stores empty values, because Grafana ignores an empty jsonData', async () => {
  stored = { systemPrompt: 'Mine', suggestions: ['A'] };
  render(<SettingsForm />);

  expect(await prompt()).toHaveValue('Mine');
  fireEvent.click(screen.getByRole('button', { name: 'Restore the original prompt' }));
  fireEvent.click(screen.getByRole('button', { name: 'Restore the original questions' }));
  save();

  await waitFor(() => expect(posted()).toHaveLength(1));
  expect(stored).toEqual({ systemPrompt: '', suggestions: [] });
});

it('treats empty stored values as the defaults', async () => {
  stored = { systemPrompt: '', suggestions: [] };
  render(<SettingsForm />);
  expect(await prompt()).toHaveValue(DEFAULT_SYSTEM_PROMPT);
  expect(((await questions()) as HTMLTextAreaElement).value).toContain('Interpret the results');
});

it('does not save too many questions', async () => {
  render(<SettingsForm />);
  const lines = Array.from({ length: MAX_SUGGESTIONS + 1 }, (_, i) => `Question ${i}`).join('\n');
  fireEvent.change(await questions(), { target: { value: lines } });
  expect(await screen.findByText(`You can add up to ${MAX_SUGGESTIONS} questions.`)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});

it('hides the form when the stored values cannot be read', async () => {
  mockFetch.mockReturnValue(throwError(() => ({ data: { message: 'no access' } })));
  render(<SettingsForm />);
  expect(await screen.findByText('no access')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
