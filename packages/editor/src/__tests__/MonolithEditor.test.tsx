import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MarkdownRenderOptions } from '@monolith/markdown';
import { MonolithEditor } from '../MonolithEditor';

const sampleDoc = `---\ntitle: Test Page\n---\n\n# Hello Modes\n`;

const markdownOptions: MarkdownRenderOptions = {
  resolveWikiLinkHref: (target: string) => `test://${target}`
};

describe('MonolithEditor', () => {
  it('hides the preview panel in source mode and reveals it in reading mode', async () => {
    const { container, rerender } = render(
      <MonolithEditor
        doc={sampleDoc}
        onDocChange={vi.fn()}
        mode="source"
        onModeChange={vi.fn()}
        showFrontmatter={false}
        markdownOptions={markdownOptions}
      />
    );

    expect(container.querySelector('.monolith-editor__preview')).toBeNull();

    rerender(
      <MonolithEditor
        doc={sampleDoc}
        onDocChange={vi.fn()}
        mode="reading"
        onModeChange={vi.fn()}
        showFrontmatter={false}
        markdownOptions={markdownOptions}
      />
    );

    expect(await screen.findByText('Hello Modes')).toBeInTheDocument();
    expect(container.querySelector('.monolith-editor__preview')).not.toBeNull();
  });

  it('emits mode changes when toolbar buttons are clicked', () => {
    const handleModeChange = vi.fn();

    render(
      <MonolithEditor
        doc={sampleDoc}
        onDocChange={vi.fn()}
        mode="source"
        onModeChange={handleModeChange}
        showFrontmatter={false}
        markdownOptions={markdownOptions}
      />
    );

    const liveButton = screen.getByRole('tab', { name: 'Live Preview' });
    fireEvent.click(liveButton);

    expect(handleModeChange).toHaveBeenCalledWith('live');
  });
});
