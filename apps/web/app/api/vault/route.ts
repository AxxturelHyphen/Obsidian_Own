import { NextResponse } from 'next/server';
import { join } from 'node:path';
import { loadVault, saveVaultNote } from '@monolith/fs';
import { VaultIndexer } from '@monolith/indexer';

export const dynamic = 'force-dynamic';

const resolveVaultPath = () => join(process.cwd(), '..', '..', 'docs', 'seed_vault');

export async function GET() {
  const vaultPath = resolveVaultPath();
  const snapshot = await loadVault(vaultPath);
  const indexer = new VaultIndexer();
  indexer.indexNotes(snapshot.notes);

  return NextResponse.json({
    path: vaultPath,
    notes: snapshot.notes,
    metadata: indexer.listNotes(),
    updatedAt: new Date().toISOString()
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { id, content } = body as { id: string; content: string };
  if (!id || typeof content !== 'string') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const vaultPath = resolveVaultPath();
  await saveVaultNote(vaultPath, id, content);

  const snapshot = await loadVault(vaultPath);
  const indexer = new VaultIndexer();
  indexer.indexNotes(snapshot.notes);

  return NextResponse.json({
    path: vaultPath,
    notes: snapshot.notes,
    metadata: indexer.listNotes(),
    note: indexer.getNote(id) ?? null
  });
}
