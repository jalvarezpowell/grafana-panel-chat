import { useEffect, useState } from 'react';
import { llm } from '@grafana/llm';

export type LLMStatus = 'checking' | 'ready' | 'unavailable';

export function useLLMStatus(): LLMStatus {
  const [status, setStatus] = useState<LLMStatus>('checking');
  useEffect(() => {
    let active = true;
    llm
      .enabled()
      .catch(() => false)
      .then((enabled) => active && setStatus(enabled ? 'ready' : 'unavailable'));
    return () => {
      active = false;
    };
  }, []);
  return status;
}
