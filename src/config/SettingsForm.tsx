import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import type { GrafanaTheme2 } from '@grafana/data';
import { Alert, Button, Field, LoadingPlaceholder, TextArea, useStyles2 } from '@grafana/ui';
import { DEFAULT_SYSTEM_PROMPT, describeError } from '../chat/assistant';
import { messages } from '../i18n';
import {
  type AppSettings,
  MAX_PROMPT_LENGTH,
  MAX_SUGGESTIONS,
  loadSettings,
  parseSuggestions,
  saveSettings,
} from '../settings';

interface FormValues {
  prompt: string;
  questions: string;
}

const defaults = (): FormValues => ({
  prompt: DEFAULT_SYSTEM_PROMPT,
  questions: messages().suggestions.join('\n'),
});

const toForm = ({ systemPrompt, suggestions }: AppSettings): FormValues => ({
  prompt: systemPrompt ?? defaults().prompt,
  questions: suggestions?.join('\n') ?? defaults().questions,
});

/** Text equal to the default, or empty, is not stored, so that it keeps following the plugin and the user's language. */
function toSettings({ prompt, questions }: FormValues): AppSettings {
  const systemPrompt = prompt.trim();
  const suggestions = parseSuggestions(questions);
  return {
    systemPrompt: systemPrompt && systemPrompt !== DEFAULT_SYSTEM_PROMPT ? systemPrompt : undefined,
    suggestions:
      suggestions.length && suggestions.join('\n') !== messages().suggestions.join('\n') ? suggestions : undefined,
  };
}

export function SettingsForm() {
  const styles = useStyles2(getStyles);
  const t = messages();
  const [saved, setSaved] = useState<FormValues>();
  const [form, setForm] = useState<FormValues>(defaults);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    loadSettings().then(
      (settings) => {
        if (active) {
          setSaved(toForm(settings));
          setForm(toForm(settings));
        }
      },
      (err) => active && setError(describeError(err))
    );
    return () => {
      active = false;
    };
  }, []);

  if (!saved) {
    // Without the stored values the form stays hidden: saving it could overwrite them.
    return error ? (
      <Alert severity="error" title={t.settingsLoadError}>
        {error}
      </Alert>
    ) : (
      <LoadingPlaceholder text={t.loading} />
    );
  }

  const change = (values: Partial<FormValues>) => {
    setForm({ ...form, ...values });
    setJustSaved(false);
  };

  const save = async () => {
    setSaving(true);
    setError(undefined);
    try {
      const settings = toSettings(form);
      await saveSettings(settings);
      setSaved(toForm(settings));
      setForm(toForm(settings));
      setJustSaved(true);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  const promptTooLong = form.prompt.length > MAX_PROMPT_LENGTH;
  const tooManyQuestions = parseSuggestions(form.questions).length > MAX_SUGGESTIONS;
  const dirty = form.prompt !== saved.prompt || form.questions !== saved.questions;

  return (
    <div className={styles.form}>
      <Field
        label={t.promptLabel}
        description={t.promptHelp}
        invalid={promptTooLong}
        error={t.promptTooLong(MAX_PROMPT_LENGTH)}
      >
        <TextArea
          id="panel-chat-prompt"
          rows={18}
          value={form.prompt}
          onChange={(event) => change({ prompt: event.currentTarget.value })}
        />
      </Field>
      <Button
        className={styles.restore}
        variant="secondary"
        size="sm"
        icon="history"
        disabled={form.prompt === defaults().prompt}
        onClick={() => change({ prompt: defaults().prompt })}
      >
        {t.restorePrompt}
      </Button>

      <Field
        label={t.questionsLabel}
        description={t.questionsHelp}
        invalid={tooManyQuestions}
        error={t.tooManyQuestions(MAX_SUGGESTIONS)}
      >
        <TextArea
          id="panel-chat-questions"
          rows={6}
          value={form.questions}
          onChange={(event) => change({ questions: event.currentTarget.value })}
        />
      </Field>
      <Button
        className={styles.restore}
        variant="secondary"
        size="sm"
        icon="history"
        disabled={form.questions === defaults().questions}
        onClick={() => change({ questions: defaults().questions })}
      >
        {t.restoreQuestions}
      </Button>

      <Alert severity="info" title={t.noSecrets} />
      {error && (
        <Alert severity="error" title={t.settingsSaveError}>
          {error}
        </Alert>
      )}
      {justSaved && <Alert severity="success" title={t.settingsSaved} />}
      <Button disabled={!dirty || saving || promptTooLong || tooManyQuestions} onClick={save}>
        {saving ? t.saving : t.save}
      </Button>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  form: css({ maxWidth: 900, marginTop: theme.spacing(3) }),
  restore: css({ marginBottom: theme.spacing(3) }),
});
