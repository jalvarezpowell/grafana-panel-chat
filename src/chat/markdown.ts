import { renderMarkdown } from '@grafana/data';

/**
 * Grafana already sanitizes the HTML. Elements that load external resources are removed as well: malicious data could
 * lead the model to write an image whose URL leaks the panel content without anyone clicking.
 */
export function renderAnswer(markdown: string): string {
  const doc = new DOMParser().parseFromString(renderMarkdown(markdown), 'text/html');
  doc
    .querySelectorAll('img, picture, source, video, audio, iframe, object, embed, svg, link, style')
    .forEach((element) => element.remove());
  doc.querySelectorAll('[style], [background]').forEach((element) => {
    element.removeAttribute('style');
    element.removeAttribute('background');
  });
  doc.querySelectorAll('a').forEach((link) => {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });
  return doc.body.innerHTML;
}
