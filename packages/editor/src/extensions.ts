import { EditorState, Extension, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  highlightActiveLine,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  keymap,
  lineNumbers
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import {
  HighlightStyle,
  bracketMatching,
  syntaxHighlighting
} from '@codemirror/language';
import { tags } from '@lezer/highlight';

const editorTheme = EditorView.theme({
  '&': {
    backgroundColor: 'var(--monolith-editor-bg, transparent)',
    color: 'var(--monolith-editor-fg, inherit)',
    fontFamily:
      'var(--monolith-editor-font, "JetBrains Mono", "Fira Code", "SFMono-Regular", Menlo, monospace)',
    fontSize: 'var(--monolith-editor-font-size, 15px)'
  },
  '.cm-content': {
    padding: '12px'
  },
  '.cm-scroller': {
    fontFamily:
      'var(--monolith-editor-font, "JetBrains Mono", "Fira Code", "SFMono-Regular", Menlo, monospace)'
  },
  '.cm-gutters': {
    backgroundColor: 'var(--monolith-editor-gutter-bg, transparent)',
    color: 'var(--monolith-editor-gutter-fg, rgba(140, 144, 160, 0.75))',
    border: 'none'
  },
  '.cm-activeLineGutter': {
    color: 'var(--monolith-editor-accent, #7aa2f7)',
    fontWeight: 600
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--monolith-editor-active-line, rgba(122, 162, 247, 0.08))'
  },
  '&.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--monolith-editor-selection, rgba(122, 162, 247, 0.35))'
  },
  '.cm-wikilink': {
    color: 'var(--monolith-editor-accent, #7aa2f7)',
    cursor: 'pointer'
  },
  '.cm-callout-line': {
    backgroundColor: 'var(--monolith-editor-callout-line, rgba(122, 162, 247, 0.06))',
    borderLeft: '3px solid var(--monolith-editor-accent, #7aa2f7)'
  }
});

const highlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontSize: '1.6em', fontWeight: 'bold' },
  { tag: tags.heading2, fontSize: '1.4em', fontWeight: 'bold' },
  { tag: tags.heading3, fontSize: '1.2em', fontWeight: 'bold' },
  { tag: tags.heading4, fontSize: '1.1em', fontWeight: 'bold' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strong, fontWeight: 'bold' },
  { tag: tags.keyword, color: 'var(--monolith-editor-keyword, #bb9af7)' },
  { tag: tags.list, color: 'var(--monolith-editor-gutter-fg, rgba(140, 144, 160, 0.75))' },
  { tag: tags.quote, color: 'var(--monolith-editor-quote, #7dc4e4)' },
  { tag: tags.monospace, color: 'var(--monolith-editor-inline-code, #e0af68)' },
  {
    tag: tags.link,
    color: 'var(--monolith-editor-accent, #7aa2f7)',
    textDecoration: 'none'
  },
  { tag: tags.atom, color: 'var(--monolith-editor-atom, #bb9af7)' },
  { tag: tags.comment, color: 'var(--monolith-editor-comment, #565f89)' },
  { tag: tags.string, color: 'var(--monolith-editor-string, #9ece6a)' },
  { tag: tags.number, color: 'var(--monolith-editor-number, #ff9e64)' }
]);

const wikilinkDecoration = Decoration.mark({ class: 'cm-wikilink' });

const createWikilinkPlugin = () =>
  ViewPlugin.fromClass(
    class {
      decorations: ReturnType<typeof Decoration.set>;

      constructor(view: EditorView) {
        this.decorations = this.buildDecorations(view);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = this.buildDecorations(update.view);
        }
      }

      buildDecorations(view: EditorView) {
        const builder = new RangeSetBuilder<Decoration>();
        const pattern = /\[\[[^[\]]+\]\]/g;

        for (const { from, to } of view.visibleRanges) {
          const text = view.state.doc.sliceString(from, to);
          let match: RegExpExecArray | null;

          while ((match = pattern.exec(text)) !== null) {
            const start = from + match.index;
            const end = start + match[0].length;
            builder.add(start, end, wikilinkDecoration);
          }
        }

        return builder.finish();
      }
    },
    {
      decorations: (plugin) => plugin.decorations
    }
  );

const calloutLineDecoration = Decoration.line({ class: 'cm-callout-line' });

const createCalloutPlugin = () =>
  ViewPlugin.fromClass(
    class {
      decorations: ReturnType<typeof Decoration.set>;

      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView) {
        const builder = new RangeSetBuilder<Decoration>();

        for (const { from, to } of view.visibleRanges) {
          let line = view.state.doc.lineAt(from);
          while (line.from < to) {
            const text = line.text.trimStart();
            if (text.startsWith('> [!')) {
              builder.add(line.from, line.from, calloutLineDecoration);
            }
            if (line.to >= to) {
              break;
            }
            line = view.state.doc.line(line.number + 1);
          }
        }

        return builder.finish();
      }
    },
    {
      decorations: (plugin) => plugin.decorations
    }
  );

export const createMonolithEditorExtensions = (): Extension[] => [
  highlightSpecialChars(),
  history(),
  drawSelection(),
  dropCursor(),
  EditorState.allowMultipleSelections.of(true),
  EditorView.lineWrapping,
  highlightActiveLine(),
  lineNumbers(),
  bracketMatching(),
  closeBrackets(),
  keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
  markdown({
    base: markdownLanguage,
    extensions: [],
    addKeymap: true
  }),
  syntaxHighlighting(highlightStyle),
  editorTheme,
  createWikilinkPlugin(),
  createCalloutPlugin()
];
