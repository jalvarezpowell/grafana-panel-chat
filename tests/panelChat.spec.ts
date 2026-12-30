import type { Page } from '@playwright/test';
import pluginJson from '../src/plugin.json';
import { expect, test } from './fixtures';

// The last test changes settings that the others read.
test.describe.configure({ mode: 'serial' });

const LLM = '**/api/plugins/grafana-llm-app';

/** Mocks Grafana LLM, so that the test needs no provider or key. */
async function mockLLM(page: Page) {
  const requests: Array<{ messages: Array<{ role: string; content: string }> }> = [];
  await page.route(`${LLM}/settings`, (route) => route.fulfill({ json: { enabled: true, jsonData: {} } }));
  await page.route(`${LLM}/health`, (route) =>
    route.fulfill({
      json: { status: 'OK', details: { version: '1.0.0', llmProvider: { configured: true, ok: true } } },
    })
  );
  await page.route(`${LLM}/resources/**/chat/completions`, (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: { choices: [{ index: 0, message: { role: 'assistant', content: 'The peak is **95%**.' } }] },
    });
  });
  return requests;
}

async function openChat(page: Page, title: string) {
  const header = page.getByTestId(`data-testid Panel header ${title}`);
  await header.hover();
  await page.getByTestId(`data-testid Panel menu ${title}`).click();
  await page.getByRole('menuitem', { name: 'Extensions' }).hover();
  await page.getByRole('menuitem', { name: 'Ask AI about this panel' }).click();
}

test('answers with the data, data source and variables of the panel', async ({ gotoDashboardPage, page }) => {
  const requests = await mockLLM(page);
  await gotoDashboardPage({ uid: 'panelchat-demo' });
  await openChat(page, 'CPU by server');

  await page.getByRole('button', { name: 'Interpret the results of this panel' }).click();
  await expect(page.getByText('95%')).toBeVisible();

  const context = requests[0].messages[0].content;
  expect(context).toContain('"max":95');
  expect(context).toContain('"name":"TestData"');
  expect(context).toContain('"name":"server","label":"Server","type":"custom","value":"web-01"');
});

test('warns when Grafana LLM is not installed', async ({ gotoDashboardPage, page }) => {
  await page.route(`${LLM}/settings`, (route) => route.fulfill({ status: 404, json: {} }));
  await gotoDashboardPage({ uid: 'panelchat-demo' });
  await openChat(page, 'Orders · web-01');
  await expect(page.getByRole('dialog', { name: 'Ask AI: Orders · web-01' })).toBeVisible();
  await expect(page.getByText('AI is not available yet')).toBeVisible();
});

test('uses the prompt and questions saved in the configuration', async ({
  gotoAppConfigPage,
  gotoDashboardPage,
  page,
}) => {
  const requests = await mockLLM(page);
  const prompt = page.getByRole('textbox', { name: /System prompt/ });
  const questions = page.getByRole('textbox', { name: /Suggested questions/ });
  const save = page.getByRole('button', { name: 'Save', exact: true });

  await gotoAppConfigPage({ pluginId: pluginJson.id });
  await prompt.fill('Answer in one line.');
  await questions.fill('¿Cuál es el máximo?');
  await save.click();
  await expect(page.getByText('Settings saved.')).toBeVisible();

  await gotoDashboardPage({ uid: 'panelchat-demo' });
  await openChat(page, 'CPU by server');
  await page.getByRole('button', { name: '¿Cuál es el máximo?' }).click();
  await expect(page.getByText('95%')).toBeVisible();
  expect(requests[0].messages[0].content).toMatch(/^Answer in one line\.\n\nPanel context/);

  await gotoAppConfigPage({ pluginId: pluginJson.id });
  await expect(prompt).toHaveValue('Answer in one line.');
  await page.getByRole('button', { name: 'Restore the original prompt' }).click();
  await page.getByRole('button', { name: 'Restore the original questions' }).click();
  await save.click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  await page.reload();
  await expect(prompt).toHaveValue(/^You are an assistant embedded in Grafana/);
});
