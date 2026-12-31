import React from 'react';
import { Alert, LoadingPlaceholder } from '@grafana/ui';
import { LLMUnavailable } from '../chat/LLMUnavailable';
import { useLLMStatus } from '../chat/useLLMStatus';
import { messages } from '../i18n';
import { SettingsForm } from './SettingsForm';

export default function ConfigPage() {
  const status = useLLMStatus();
  const t = messages();
  return (
    <div>
      {status === 'checking' && <LoadingPlaceholder text={t.checking} />}
      {status === 'unavailable' && <LLMUnavailable />}
      {status === 'ready' && <Alert severity="success" title={t.readyTitle} />}
      <p>{t.howToUse}</p>
      <p>{t.privacy}</p>
      <SettingsForm />
    </div>
  );
}
