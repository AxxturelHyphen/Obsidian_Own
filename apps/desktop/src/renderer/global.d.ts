import type { Backlink, NoteSummary, SearchResult } from '@monolith/indexer';
import type { ParsedNote } from '@monolith/parser';

export {};

type VaultLoadPayload = {
  path: string;
  notes: NoteSummary[];
  initialNote: ParsedNote | null;
};

type VaultBacklinkPayload = {
  backlinks: Backlink[];
  unlinked: Backlink[];
};

declare global {
  interface Window {
    monolith: {
      getVersion: () => Promise<string>;
      vault: {
        getDefaultPath: () => Promise<string>;
        load: (path?: string) => Promise<VaultLoadPayload>;
        listNotes: () => Promise<NoteSummary[]>;
        getNote: (id: string) => Promise<ParsedNote | undefined>;
        search: (query: string) => Promise<SearchResult[]>;
        getBacklinks: (id: string) => Promise<VaultBacklinkPayload>;
        saveNote: (payload: { id: string; content: string }) => Promise<{
          note: ParsedNote | undefined;
          metadata: NoteSummary[];
        }>;
        onDidRefresh: (callback: (payload: { notes: NoteSummary[] }) => void) => () => void;
      };
    };
  }
}

declare module '*.css';
