import { useEffect, useMemo, useRef, useState } from 'react';
import type { MarkdownRenderOptions } from '@monolith/markdown';
import { renderMarkdownToHtml } from '@monolith/markdown';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { createMonolithEditorExtensions } from './extensions';
import { parseFrontmatter, updateFrontmatter, FrontmatterRecord } from './frontmatter';
import { FrontmatterPanel } from './FrontmatterPanel';

export type EditorMode = 'source' | 'live' | 'reading';

export interface MonolithEditorProps {
  doc: string;
  onDocChange: (doc: string) => void;
  mode: EditorMode;
  onModeChange?: (mode: EditorMode) => void;
  readOnly?: boolean;
  className?: string;
  markdownOptions?: MarkdownRenderOptions;
  showFrontmatter?: boolean;
  onFrontmatterChange?: (frontmatter: FrontmatterRecord) => void;
}

const editorModes: EditorMode[] = ['source', 'live', 'reading'];

const modeLabels: Record<EditorMode, string> = {
  source: 'Source',
  live: 'Live Preview',
  reading: 'Reading'
};

export const MonolithEditor = ({
  doc,
  onDocChange,
  mode,
  onModeChange,
  readOnly = false,
  className,
  markdownOptions,
  showFrontmatter = true,
  onFrontmatterChange
}: MonolithEditorProps) => {
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onDocChange);
  onChangeRef.current = onDocChange;

  const editableCompartmentRef = useRef(new Compartment());
  const extensions = useMemo(() => createMonolithEditorExtensions(), []);

  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [isRenderingPreview, setRenderingPreview] = useState(false);

  const parsedFrontmatter = useMemo(() => parseFrontmatter(doc), [doc]);

  const handleFrontmatterCommit = (frontmatter: FrontmatterRecord) => {
    if (onFrontmatterChange) {
      onFrontmatterChange(frontmatter);
    }
    const nextDoc = updateFrontmatter(doc, frontmatter);
    if (nextDoc !== doc) {
      onDocChange(nextDoc);
    }
  };

  useEffect(() => {
    if (mode === 'live' || mode === 'reading') {
      let cancelled = false;
      setRenderingPreview(true);
      renderMarkdownToHtml(doc, markdownOptions)
        .then((html: string) => {
          if (!cancelled) {
            setPreviewHtml(html);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setRenderingPreview(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }

    return undefined;
  }, [doc, markdownOptions, mode]);

  useEffect(() => {
    if (!editorContainerRef.current || editorViewRef.current) {
      return;
    }

    const startState = EditorState.create({
      doc,
      extensions: [
        editableCompartmentRef.current.of(EditorView.editable.of(!readOnly)),
        ...extensions,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        })
      ]
    });

    const view = new EditorView({
      state: startState,
      parent: editorContainerRef.current
    });

    editorViewRef.current = view;

    return () => {
      view.destroy();
      editorViewRef.current = null;
    };
  }, [doc, extensions, readOnly]);

  useEffect(() => {
    const view = editorViewRef.current;
    if (!view) {
      return;
    }

    const currentDoc = view.state.doc.toString();
    if (doc !== currentDoc) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: doc }
      });
    }
  }, [doc]);

  useEffect(() => {
    const view = editorViewRef.current;
    if (!view) {
      return;
    }

    view.dispatch({
      effects: editableCompartmentRef.current.reconfigure(EditorView.editable.of(!readOnly))
    });
  }, [readOnly]);

  const rootClassName = ['monolith-editor', className].filter(Boolean).join(' ');

  return (
    <div className={rootClassName}>
      <div className="monolith-editor__toolbar" role="tablist" aria-label="Editor modes">
        {editorModes.map((candidateMode) => (
          <button
            key={candidateMode}
            type="button"
            role="tab"
            aria-selected={mode === candidateMode}
            className={`monolith-editor__mode ${mode === candidateMode ? 'is-active' : ''}`}
            onClick={() => onModeChange?.(candidateMode)}
          >
            {modeLabels[candidateMode]}
          </button>
        ))}
      </div>

      <div className={`monolith-editor__workspace monolith-editor__workspace--${mode}`}>
        <div
          ref={editorContainerRef}
          className={`monolith-editor__codemirror${mode === 'reading' ? ' is-hidden' : ''}`}
        />
        {(mode === 'live' || mode === 'reading') && (
          <div className="monolith-editor__preview">
            {isRenderingPreview ? (
              <div className="monolith-editor__preview-loading">Rendering preview…</div>
            ) : (
              <div
                className="monolith-editor__preview-content"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            )}
          </div>
        )}
      </div>

      {showFrontmatter && (
        <div className="monolith-editor__frontmatter">
          <FrontmatterPanel
            frontmatter={parsedFrontmatter.frontmatter}
            onChange={handleFrontmatterCommit}
            readOnly={readOnly}
          />
        </div>
      )}
    </div>
  );
};

export default MonolithEditor;
