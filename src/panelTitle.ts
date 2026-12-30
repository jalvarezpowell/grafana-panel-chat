import type { PluginExtensionPanelContext } from '@grafana/data';
import { getTemplateSrv } from '@grafana/runtime';

/** Grafana passes the title as it was written, with its variables unresolved. */
export const panelTitle = ({ title, scopedVars }: PluginExtensionPanelContext) =>
  getTemplateSrv().replace(title, scopedVars, 'text');
