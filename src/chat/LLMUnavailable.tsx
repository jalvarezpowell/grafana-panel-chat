import React from 'react';
import { locationUtil } from '@grafana/data';
import { Alert } from '@grafana/ui';
import { messages } from '../i18n';

// A plain <a>: the modal can render outside Grafana's router, where TextLink throws.
export const LLMUnavailable = () => {
  const t = messages();
  return (
    <Alert severity="warning" title={t.unavailableTitle}>
      <p>{t.unavailableBody}</p>
      <a className="external-link" href={locationUtil.assureBaseUrl('/plugins/grafana-llm-app')}>
        {t.unavailableLink}
      </a>
    </Alert>
  );
};
