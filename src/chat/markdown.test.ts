import { renderAnswer } from './markdown';

it('keeps the formatting and opens links in a new tab', () => {
  const html = renderAnswer('**hello** [doc](https://example.com)');
  expect(html).toContain('<strong>hello</strong>');
  expect(html).toContain('rel="noopener noreferrer"');
});

it('removes everything that would load external resources', () => {
  const html = renderAnswer(
    '![x](https://evil.test/?d=1)\n\n<img src="https://evil.test/2"> <p style="background:url(https://evil.test/3)">a</p>'
  );
  expect(html).not.toContain('evil.test');
});
