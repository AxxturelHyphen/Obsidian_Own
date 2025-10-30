import matter from 'gray-matter';

export type FrontmatterPrimitive = string | number | boolean | string[];

export type FrontmatterRecord = Record<string, FrontmatterPrimitive>;

export interface ParsedFrontmatter {
  frontmatter: FrontmatterRecord;
  body: string;
  hasFrontmatter: boolean;
}

const normalizeValue = (value: unknown): FrontmatterPrimitive => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }

  if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  if (value === null || value === undefined) {
    return '';
  }

  return JSON.stringify(value);
};

export const parseFrontmatter = (doc: string): ParsedFrontmatter => {
  const parsed = matter(doc);
  const rawData = parsed.data ?? {};
  const normalizedEntries = Object.entries(rawData).map(([key, value]) => [key, normalizeValue(value)]);

  const frontmatter: FrontmatterRecord = Object.fromEntries(normalizedEntries);

  return {
    frontmatter,
    body: parsed.content,
    hasFrontmatter: Boolean(parsed.matter && parsed.matter.length > 0)
  };
};

export const updateFrontmatter = (doc: string, next: FrontmatterRecord): string => {
  const parsed = matter(doc);
  const entries = Object.entries(next).filter(([key]) => key.trim().length > 0);

  if (!entries.length) {
    return parsed.content.replace(/^\n/, '');
  }

  const cleanFrontmatter = entries.reduce<FrontmatterRecord>((acc, [key, value]) => {
    acc[key] = value;
    return acc;
  }, {});

  const serialized = matter.stringify(parsed.content.replace(/^\n/, ''), cleanFrontmatter);

  return serialized.endsWith('\n') ? serialized : `${serialized}\n`;
};

export const setFrontmatterValue = (
  frontmatter: FrontmatterRecord,
  key: string,
  value: FrontmatterPrimitive
): FrontmatterRecord => ({
  ...frontmatter,
  [key]: value
});

export const removeFrontmatterKey = (
  frontmatter: FrontmatterRecord,
  key: string
): FrontmatterRecord => {
  const { [key]: _removed, ...rest } = frontmatter;
  return rest;
};
