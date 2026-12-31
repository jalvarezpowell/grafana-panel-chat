import React, { Suspense, lazy } from 'react';
import { AppPlugin, PluginExtensionPoints, type PluginExtensionPanelContext } from '@grafana/data';
import { LoadingPlaceholder } from '@grafana/ui';
import { messages } from './i18n';
import { panelTitle } from './panelTitle';
import pluginJson from './plugin.json';

const PanelChat = lazy(() => import('./chat/PanelChat'));
const LazyConfigPage = lazy(() => import('./config/ConfigPage'));

const ConfigPage = () => (
  <Suspense fallback={<LoadingPlaceholder text={messages().loading} />}>
    <LazyConfigPage />
  </Suspense>
);

// Grafana requires the title, description and target to match plugin.json. `configure` translates them.
const [menuLink] = pluginJson.extensions.addedLinks;

export const plugin = new AppPlugin<{}>()
  .addConfigPage({
    title: messages().configTab,
    icon: 'cog',
    body: ConfigPage,
    id: 'configuration',
  })
  .addLink<PluginExtensionPanelContext>({
    title: menuLink.title,
    description: menuLink.description,
    targets: [PluginExtensionPoints.DashboardPanelMenu],
    icon: 'ai',
    configure: () => ({ title: messages().linkTitle, description: messages().linkDescription }),
    onClick: (_, { context, openModal }) => {
      if (!context) {
        return;
      }
      openModal({
        title: `${messages().modalTitle}: ${panelTitle(context) || messages().untitledPanel}`,
        width: 800,
        body: () => (
          <Suspense fallback={<LoadingPlaceholder text={messages().loading} />}>
            <PanelChat panel={context} />
          </Suspense>
        ),
      });
    },
  });
