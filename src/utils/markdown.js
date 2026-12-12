import MarkdownIt from 'markdown-it';
import mk from '@vscode/markdown-it-katex';

const katexPlugin = mk.default || mk;

const md = new MarkdownIt({
  html: true,
  breaks: true,
  linkify: false,
  typographer: false,
});

md.use(katexPlugin, {
  throwOnError: false,
  errorColor: '#cc0000',
});

export function renderMarkdown(content) {
  if (!content) return '';
  return md.render(String(content));
}

export function renderInlineMarkdown(content) {
  if (!content) return '';
  return md.renderInline(String(content));
}
