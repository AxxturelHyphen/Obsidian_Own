---
title: Search Engine Core
tags:
  - project/search
status: complete
---

# Search Engine Core

Implements tokenization and inverted index.

```mermaid
flowchart TD
  subgraph Indexer
    parse --> tokens --> postings
  end

  parse[[Parse]] --> tokens
  tokens --> postings[(Postings)]
```

See [[Projects/Search Refactor]] for integration tasks.
