import React, { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import type { GrafanaTheme2, PluginExtensionPanelContext } from '@grafana/data';
import { Alert, Button, LoadingPlaceholder, TextArea, useStyles2 } from '@grafana/ui';
import { type ChatMessage, askAboutPanel, describeError } from './assistant';
import { LLMUnavailable } from './LLMUnavailable';
import { renderAnswer } from './markdown';
import { messages as translations } from '../i18n';
import { serializeSummary, summarizePanel } from './panelContext';
import { useLLMStatus } from './useLLMStatus';
import { useSettings } from './useSettings';

interface Props {
  panel: PluginExtensionPanelContext;
}

export default function PanelChat({ panel }: Props) {
  const styles = useStyles2(getStyles);
  const t = translations();
  const status = useLLMStatus();
  const settings = useSettings();
  // Snapshot of the panel when the chat opens, so that every answer refers to the same data.
  const context = useMemo(() => serializeSummary(summarizePanel(panel)), [panel]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const endRef = useRef<HTMLDivElement>(null);
  // Identifies the current request, to discard answers that arrive after the chat is closed or reset.
  const requestRef = useRef(0);

  useEffect(
    () => () => {
      requestRef.current++;
    },
    []
  );

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages, pending, error]);

  const ask = async (history: ChatMessage[]) => {
    const request = ++requestRef.current;
    setMessages(history);
    setError(undefined);
    setPending(true);
    try {
      const content = await askAboutPanel(context, history, settings?.systemPrompt);
      if (request === requestRef.current) {
        setMessages([...history, { role: 'assistant', content }]);
      }
    } catch (err) {
      if (request === requestRef.current) {
        setError(describeError(err));
      }
    } finally {
      if (request === requestRef.current) {
        setPending(false);
      }
    }
  };

  const send = (text: string) => {
    const content = text.trim();
    if (!content || pending || status !== 'ready') {
      return;
    }
    setDraft('');
    // A question that failed has no answer; drop it so that two user turns are never sent in a row.
    const answered = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages;
    ask([...answered, { role: 'user', content }]);
  };

  const reset = () => {
    requestRef.current++;
    setMessages([]);
    setError(undefined);
    setPending(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft);
    }
  };

  if (status === 'checking' || !settings) {
    return <LoadingPlaceholder text={t.checking} />;
  }

  return (
    <div className={styles.container}>
      {status === 'unavailable' && <LLMUnavailable />}

      <div className={styles.messages} role="log" aria-label={t.conversation}>
        {messages.length === 0 && (
          <div className={styles.suggestions}>
            {(settings.suggestions ?? t.suggestions).map((text) => (
              <Button key={text} variant="secondary" size="sm" disabled={status !== 'ready'} onClick={() => send(text)}>
                {text}
              </Button>
            ))}
          </div>
        )}
        {messages.map((message, index) =>
          message.role === 'user' ? (
            <div key={index} className={styles.question}>
              {message.content}
            </div>
          ) : (
            <Answer key={index} content={message.content} />
          )
        )}
        {pending && <LoadingPlaceholder text={t.thinking} />}
        {error && (
          <Alert severity="error" title={t.errorTitle}>
            <p>{error}</p>
            <Button size="sm" variant="secondary" onClick={() => ask(messages)}>
              {t.retry}
            </Button>
          </Alert>
        )}
        <div ref={endRef} />
      </div>

      <div className={styles.composer}>
        <TextArea
          aria-label={t.inputLabel}
          placeholder={t.inputPlaceholder}
          rows={2}
          value={draft}
          disabled={status !== 'ready'}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        <Button icon="message" disabled={status !== 'ready' || pending || !draft.trim()} onClick={() => send(draft)}>
          {t.send}
        </Button>
        {messages.length > 0 && (
          <Button variant="secondary" fill="text" onClick={reset}>
            {t.newConversation}
          </Button>
        )}
      </div>

      <details className={styles.details}>
        <summary>{t.showContext}</summary>
        <pre className={styles.context}>{context}</pre>
      </details>
    </div>
  );
}

function Answer({ content }: { content: string }) {
  const styles = useStyles2(getStyles);
  const html = useMemo(() => renderAnswer(content), [content]);
  return <div className={`markdown-html ${styles.answer}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

const getStyles = (theme: GrafanaTheme2) => ({
  container: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(2) }),
  messages: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    minHeight: 160,
    maxHeight: '50vh',
    overflowY: 'auto',
  }),
  suggestions: css({ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: theme.spacing(1) }),
  question: css({
    alignSelf: 'flex-end',
    maxWidth: '85%',
    padding: theme.spacing(1, 1.5),
    borderRadius: theme.shape.radius.default,
    background: theme.colors.primary.transparent,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  }),
  answer: css({
    padding: theme.spacing(1, 1.5),
    borderRadius: theme.shape.radius.default,
    background: theme.colors.background.secondary,
    overflowWrap: 'anywhere',
    '& > :last-child': { marginBottom: 0 },
    '& pre': { overflowX: 'auto' },
  }),
  composer: css({ display: 'flex', alignItems: 'flex-end', gap: theme.spacing(1) }),
  details: css({ color: theme.colors.text.secondary, fontSize: theme.typography.bodySmall.fontSize }),
  context: css({ maxHeight: 200, overflow: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }),
});
