import { useEffect, useState } from 'react';
import { type AppSettings, loadSettings } from '../settings';

/** Undefined while loading. The chat still works with the defaults when the settings cannot be read. */
export function useSettings(): AppSettings | undefined {
  const [settings, setSettings] = useState<AppSettings>();
  useEffect(() => {
    let active = true;
    loadSettings()
      .catch((error): AppSettings => {
        console.error('Panel Chat: could not read the plugin settings, using the defaults', error);
        return {};
      })
      .then((loaded) => active && setSettings(loaded));
    return () => {
      active = false;
    };
  }, []);
  return settings;
}
