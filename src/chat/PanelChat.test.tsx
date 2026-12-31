import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PluginExtensionPanelContext } from '@grafana/data';
import { llm } from '@grafana/llm';
import { loadSettings } from '../settings';
import { DEFAULT_SYSTEM_PROMPT } from './assistant';
import PanelChat from './PanelChat';

jest.mock('@grafana/llm', () => ({
  llm: { enabled: jest.fn(), chatCompletions: jest.fn(), Model: { LARGE: 'large' } },
}));
jest.mock('../settings', () => ({ loadSettings: jest.fn() }));
jest.mock('@grafana/runtime', () => ({
  config: {},
  getTemplateSrv: () => ({ getVariables: () => [], replace: (text: string) => text }),
  getDataSourceSrv: () => ({ getInstanceSettings: () => undefined }),
}));

const enabled = jest.mocked(llm.enabled);
const load = jest.mocked(loadSettings);
const complete = jest.mocked(llm.chatCompletions);
const reply = (content: string) =>
  ({ choices: [{ message: { role: 'assistant', content } }] }) as Awaited<ReturnType<typeof llm.chatCompletions>>;

const panel = {
  id: 1,
  pluginId: 'stat',
  title: 'Orders north',
  timeRange: { from: 'now-1h', to: 'now' },
  timeZone: 'utc',
  dashboard: { uid: 'd', title: 'Sales', tags: [] },
  targets: [],
} as PluginExtensionPanelContext;

async function ask(text: string) {
  const input = await screen.findByRole('textbox', { name: 'Question about the panel' });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

beforeEach(() => {
  jest.resetAllMocks();
  enabled.mockResolvedValue(true);
  load.mockResolvedValue({});
});

it('sends the panel context and keeps the conversation', async () => {
  complete.mockResolvedValueOnce(reply('First')).mockResolvedValueOnce(reply('Second'));
  render(<PanelChat panel={panel} />);

  await ask('one');
  expect(await screen.findByText('First')).toBeInTheDocument();
  await ask('two');
  expect(await screen.findByText('Second')).toBeInTheDocument();

  const { messages } = complete.mock.calls[1][0];
  expect(messages[0].content).toContain(DEFAULT_SYSTEM_PROMPT);
  expect(messages[0].content).toContain('Orders north');
  expect(messages.slice(1).map((message) => message.content)).toEqual(['one', 'First', 'two']);
});

it('shows the provider error and lets the person retry', async () => {
  complete.mockRejectedValueOnce({ data: { message: 'quota exceeded' } }).mockResolvedValueOnce(reply('Done'));
  render(<PanelChat panel={panel} />);

  await ask('hello');
  expect(await screen.findByText('quota exceeded')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Done')).toBeInTheDocument();
  expect(complete.mock.calls[1][0].messages).toHaveLength(2);
});

it('discards an answer that arrives after a reset', async () => {
  let resolve!: (value: ReturnType<typeof reply>) => void;
  complete.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  render(<PanelChat panel={panel} />);

  await ask('hello');
  fireEvent.click(await screen.findByRole('button', { name: 'New conversation' }));
  resolve(reply('Late'));
  await waitFor(() => expect(screen.getByRole('button', { name: /Interpret/ })).toBeEnabled());
  expect(screen.queryByText('Late')).not.toBeInTheDocument();
});

it('explains what is missing when there is no AI provider', async () => {
  enabled.mockResolvedValue(false);
  render(<PanelChat panel={panel} />);
  expect(await screen.findByText('AI is not available yet')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Question about the panel' })).toBeDisabled();
});

it('warns when the model runs out of tokens', async () => {
  const cut = (content: string) => {
    const response = reply(content);
    response.choices[0].finish_reason = 'length';
    return response;
  };
  complete.mockResolvedValueOnce(cut('')).mockResolvedValueOnce(cut('Half'));
  render(<PanelChat panel={panel} />);

  await ask('hello');
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Half')).toBeInTheDocument();
  expect(screen.getByText(/was cut off/)).toBeInTheDocument();
});

it('uses the prompt and questions from the plugin configuration, and still adds the panel context', async () => {
  load.mockResolvedValue({ systemPrompt: 'Talk like a pirate', suggestions: ['¿Qué pasa?'] });
  complete.mockResolvedValueOnce(reply('Arr'));
  render(<PanelChat panel={panel} />);

  fireEvent.click(await screen.findByRole('button', { name: '¿Qué pasa?' }));
  expect(await screen.findByText('Arr')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Interpret/ })).not.toBeInTheDocument();
  const [system] = complete.mock.calls[0][0].messages;
  expect(system.content).toMatch(/^Talk like a pirate/);
  expect(system.content).not.toContain(DEFAULT_SYSTEM_PROMPT);
  expect(system.content).toContain('Orders north');
});

it('works with the defaults when the settings cannot be read', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  load.mockRejectedValue(new Error('403'));
  render(<PanelChat panel={panel} />);
  expect(await screen.findByRole('button', { name: /Interpret/ })).toBeEnabled();
});
