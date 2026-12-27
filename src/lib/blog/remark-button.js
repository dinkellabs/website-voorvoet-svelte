/**
 * Remark plugin that converts `!button[Label](url)` syntax to `<BlogButton>` component tags.
 *
 * @typedef {{ type: string, value?: string, children?: MarkdownNode[] }} MarkdownNode
 */

const SITE_ORIGIN_HTTPS = 'https://voorvoet.nl';
const SITE_ORIGIN_HTTP = 'http://voorvoet.nl';

/**
 * @param {string} url
 * @returns {boolean}
 */
export function isExternal(url) {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  return (
    !url.startsWith(SITE_ORIGIN_HTTPS + '/') &&
    !url.startsWith(SITE_ORIGIN_HTTP + '/') &&
    url !== SITE_ORIGIN_HTTPS &&
    url !== SITE_ORIGIN_HTTP
  );
}

/**
 * @param {string} label
 * @param {string} href
 * @returns {string}
 */
export function renderButton(label, href) {
  const external = isExternal(href);
  const extraAttrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<BlogButton label="${label.replace(/"/g, '&quot;')}" href="${href.replace(/"/g, '&quot;')}"${extraAttrs} />`;
}

/**
 * @param {string} text
 * @returns {string}
 */
export function processButtonSyntax(text) {
  return text.replace(/!button\[([^\]]*)\]\(([^)]*)\)/g, (_match, label, href) => {
    const trimLabel = label.trim();
    const trimHref = href.trim();
    if (!trimLabel || !trimHref) return _match;
    return renderButton(trimLabel, trimHref);
  });
}

/**
 * @param {MarkdownNode} node
 * @returns {string | null}
 */
function buttonFromParagraph(node) {
  const [only, ...others] = node.children ?? [];
  if (node.type !== 'paragraph' || others.length > 0 || only?.type !== 'text') return null;

  const match = /^!button\[([^\]]*)\]\(([^)]*)\)$/.exec((only.value ?? '').trim());
  const label = match?.[1]?.trim();
  const href = match?.[2]?.trim();
  return label && href ? renderButton(label, href) : null;
}

/** @param {MarkdownNode} node */
function replaceButtons(node) {
  node.children = node.children?.map((child) => {
    const button = buttonFromParagraph(child);
    if (button) return { type: 'html', value: button };
    replaceButtons(child);
    return child;
  });
}

const remarkButton = () => replaceButtons;

export default remarkButton;
