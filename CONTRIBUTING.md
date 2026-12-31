# Contributing

## Development

You need Node.js 24 and Docker.

```bash
npm install
npm run dev            # build and watch for changes
docker compose up      # Grafana at http://localhost:3000 with a sample dashboard
npm run test:ci        # unit tests
npm run e2e            # browser tests, with a mocked AI provider
```

## Testing with a real AI provider

`docker compose up` installs Grafana LLM and provisions the **Panel Chat demo** dashboard with TestData.

1. Open **Administration > Plugins > LLM** and choose a provider. Any OpenAI-compatible server works.
2. Open the **Panel Chat demo** dashboard.
3. In the menu of the **CPU by server** panel, choose **Extensions > Ask AI about this panel**.
4. Ask "Is there a spike?". The answer should mention the maximum of 95%.

## Structure

- `src/module.tsx`: registers the link in the panel menu.
- `src/chat/panelContext.ts`: summarizes the panel for the model and applies the size limits.
- `src/chat/assistant.ts`: model instructions and the call to Grafana LLM.
- `src/chat/PanelChat.tsx`: chat interface.
- `src/i18n.ts`: English and Spanish texts.
