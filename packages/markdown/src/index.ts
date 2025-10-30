import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeStringify from 'rehype-stringify';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import { visit } from 'unist-util-visit';
import type { Blockquote, Content, HTML, Paragraph, Root as MdastRoot, Text } from 'mdast';

export interface MarkdownRenderOptions {
  /**
   * Optional callback invoked when a wikilink is encountered during rendering.
   * Allows the caller to convert a note name into a vault-specific href.
   */
  resolveWikiLinkHref?: (target: string) => string;
}

const remarkCallouts = () => (tree: MdastRoot) => {
  visit(tree, 'blockquote', (node) => transformCallout(node as Blockquote));
};

const transformCallout = (node: Blockquote) => {
  if (!node.children.length) {
    return;
  }

  const first = node.children[0];
  if (!first || first.type !== 'paragraph') {
    return;
  }

  const textNode = first.children.find((child) => child.type === 'text') as Text | undefined;
  if (!textNode) {
    return;
  }

  const trimmed = textNode.value.trim();
  const match = /^\[!([A-Za-z0-9_-]+)]\s*(.*)$/.exec(trimmed);
  if (!match) {
    return;
  }

  const [, type, title] = match;
  // Remove the callout marker from the paragraph.
  textNode.value = textNode.value.replace(/^\[![^\]]+]\s*/, '').trimStart();

  node.data = node.data ?? {};
  node.data.hName = 'aside';
  node.data.hProperties = {
    ...(node.data.hProperties ?? {}),
    class: `monolith-callout monolith-callout-${type.toLowerCase()}`
  };

  if (title) {
    // Inject a heading at the top of the callout.
    const heading: Paragraph = {
      type: 'paragraph',
      data: {
        hName: 'header',
        hProperties: { class: 'monolith-callout__title' }
      },
      children: [
        {
          type: 'text',
          value: title
        }
      ]
    };
    node.children = [heading, ...node.children];
  }
};

const remarkWikilinks = (options: MarkdownRenderOptions = {}) => {
  return (tree: MdastRoot) => {
    visit(tree, 'text', (node, index, parent) => {
      if (!parent || typeof index === 'undefined') {
        return;
      }

      const value = (node as Text).value;
      if (!value.includes('[[')) {
        return;
      }

      const result: Content[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null;
      const wikiLinkPattern =
        /(!)?\[\[([^[\]#|]+)(#[^[\]|]+)?(\|([^[\]]+))?\]\]/g;

      while ((match = wikiLinkPattern.exec(value)) !== null) {
        const [raw, embedFlag, target, headingPart, , displayName] = match;
        const start = match.index;

        if (start > lastIndex) {
          result.push({
            type: 'text',
            value: value.slice(lastIndex, start)
          });
        }

        const isEmbed = Boolean(embedFlag);
        const display = displayName ?? (headingPart ? `${target}${headingPart}` : target);
        const href =
          options.resolveWikiLinkHref?.(`${target}${headingPart ?? ''}`) ??
          `monolith://vault/${encodeURIComponent(target)}${headingPart ?? ''}`;

        if (isEmbed) {
          const embedNode: HTML = {
            type: 'html',
            value: `<div class="monolith-embed" data-embed-target="${encodeURIComponent(
              target
            )}" data-embed-heading="${headingPart ? encodeURIComponent(headingPart.slice(1)) : ''}">
  <span class="monolith-embed__label">${display}</span>
</div>`
          };
          result.push(embedNode);
        } else {
          result.push({
            type: 'link',
            url: href,
            data: {
              hProperties: {
                class: 'monolith-wikilink',
                'data-wikilink-target': target,
                'data-wikilink-heading': headingPart ?? ''
              }
            },
            children: [
              {
                type: 'text',
                value: display
              }
            ]
          });
        }

        lastIndex = start + raw.length;
      }

      if (lastIndex < value.length) {
        result.push({
          type: 'text',
          value: value.slice(lastIndex)
        });
      }

      if (result.length) {
        parent.children.splice(index, 1, ...result);
      }
    });
  };
};

export const renderMarkdownToHtml = async (
  markdown: string,
  options: MarkdownRenderOptions = {}
): Promise<string> => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkCallouts)
    .use(remarkWikilinks, options)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeKatex)
    .use(rehypeHighlight)
    .use(rehypeStringify);

  const file = await processor.process(markdown);
  return String(file.value);
};
