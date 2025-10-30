import { describe, expect, it } from 'vitest';
import { parseFrontmatter, updateFrontmatter } from '../frontmatter';

describe('frontmatter utilities', () => {
  const baseDoc = `---\ntitle: Sample Note\ntags:\n  - alpha\n  - beta\npinned: true\n---\n\n# Heading\n`;

  it('parses frontmatter values preserving primitive types', () => {
    const parsed = parseFrontmatter(baseDoc);
    expect(parsed.frontmatter.title).toBe('Sample Note');
    expect(parsed.frontmatter.tags).toEqual(['alpha', 'beta']);
    expect(parsed.frontmatter.pinned).toBe(true);
    expect(parsed.body.trimStart().startsWith('# Heading')).toBe(true);
  });

  it('applies updates and removes frontmatter when empty', () => {
    const parsed = parseFrontmatter(baseDoc);
    const updatedDoc = updateFrontmatter(baseDoc, {
      ...parsed.frontmatter,
      title: 'Renamed',
      pinned: false
    });

    const reparsed = parseFrontmatter(updatedDoc);
    expect(reparsed.frontmatter.title).toBe('Renamed');
    expect(reparsed.frontmatter.pinned).toBe(false);

    const stripped = updateFrontmatter(updatedDoc, {});
    expect(stripped.startsWith('---')).toBe(false);
    expect(stripped.trimStart().startsWith('# Heading')).toBe(true);
  });
});
