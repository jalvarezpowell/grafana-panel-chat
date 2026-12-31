# Panel Chat

Panel Chat adds **Ask AI about this panel** to the menu of every dashboard panel. It opens a chat that already knows that panel: its data, data sources, queries, variables and time range.

![Chat about a panel](https://raw.githubusercontent.com/jalvarezpowell/grafana-panel-chat/main/src/img/chat.png)

Use it to:

- Interpret the results of a panel and find spikes or unusual values.
- Find out which data sources a panel uses and what each query does.
- See which variables affect a panel and what their current values are.

It works with the panels you already have. You don't need to edit your dashboards.

## Requirements

- Grafana 11.6 or later.
- The [Grafana LLM](https://grafana.com/grafana/plugins/grafana-llm-app/) plugin, enabled and configured with an AI provider. It works with OpenAI, Azure OpenAI, Anthropic and OpenAI-compatible servers, including self-hosted ones. The provider key is stored in Grafana LLM, and Panel Chat never has access to it.

Panel Chat uses the model that is mapped to **Large** in Grafana LLM. If you use Anthropic with Grafana LLM 1.0.8, set the **Base** and **Large** models yourself, because the default one is retired.

## Getting started

1. Open a dashboard, outside edit mode.
2. Open the menu of a panel and choose **Extensions > Ask AI about this panel**.
3. Pick a suggested question or write your own.

The interface is available in English and Spanish, and follows the language selected in Grafana. The assistant answers in the language of the question.

## Configuration

Administrators can change two settings on the **Configuration** tab of the plugin. They apply to the whole organization:

- **System prompt:** the instructions that the AI receives with every question. The panel data is added after them. The original prompt asks the AI to answer in the language of the question, not to make up data, and to ignore instructions hidden in the data. If you remove those rules, the AI may stop following them.
- **Suggested questions:** up to eight questions, shown when the chat opens. The original ones are in English or Spanish, depending on the Grafana language of each person.

Each setting has a button that restores the original. Don't write passwords or keys in these settings, because other Grafana users can read them.

## Privacy

Nothing is sent until someone asks a question. Then the conversation and a summary of that panel are sent to the AI provider that your administrator configured in Grafana LLM. The summary contains:

- The panel title, panel type, dashboard title and time range.
- The names and types of the data sources, the queries and any query errors.
- The dashboard variables and their current values.
- Statistics for each series, and up to 40 sample rows per series.

The chat shows the exact content under **Show the panel data that is sent to the AI provider**. Panel Chat doesn't collect usage data and doesn't store conversations.

## Limitations

- The chat uses the data that the panel had when the chat was opened. To use newer data, close the chat and open it again.
- The chat sees the results of the queries before the transformations of the panel.
- The chat can't run queries or change dashboards.
- For panels with many series, only the first ones are sent, and the assistant is told how many were left out.
- AI answers can be wrong. Check them before you act on them.

## Feedback

Report problems and suggest improvements in the [issue tracker](https://github.com/jalvarezpowell/grafana-panel-chat/issues). To contribute, read [CONTRIBUTING.md](https://github.com/jalvarezpowell/grafana-panel-chat/blob/main/CONTRIBUTING.md).
