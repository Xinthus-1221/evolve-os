import { createId, db, enqueueSync, nowIso } from "@/lib/db";
import { toDateKey } from "@/lib/date";
import type { JournalAttachment, JournalEntry, JournalMood } from "@/types";

export interface JournalEntryInput {
  title: string;
  content: string;
  mood: JournalMood;
  date?: string;
  template?: "blank" | "morning" | "evening";
  tags?: string[];
  favorite?: boolean;
  pinned?: boolean;
  attachments?: JournalAttachment[];
}

export async function createJournalEntry(
  input: JournalEntryInput
): Promise<JournalEntry> {
  const ts = nowIso();
  const entry: JournalEntry = {
    id: createId(),
    user_id: null,
    title: input.title.trim() || "Untitled Entry",
    content: input.content,
    mood: input.mood,
    date: input.date ?? toDateKey(),
    template: input.template ?? "blank",
    tags: input.tags ?? [],
    favorite: input.favorite ?? false,
    pinned: input.pinned ?? false,
    attachments: input.attachments ?? [],
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };
  await db.journal_entries.add(entry);
  await enqueueSync("journal_entries", entry.id, "upsert");
  return entry;
}

export async function updateJournalEntry(
  id: string,
  input: Partial<JournalEntryInput>
): Promise<void> {
  const patch: Partial<JournalEntry> = {
    updated_at: nowIso(),
    sync_status: "pending",
  };
  if (input.title !== undefined) {
    patch.title = input.title.trim() || "Untitled Entry";
  }
  if (input.content !== undefined) patch.content = input.content;
  if (input.mood !== undefined) patch.mood = input.mood;
  if (input.date !== undefined) patch.date = input.date;
  if (input.template !== undefined) patch.template = input.template;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.favorite !== undefined) patch.favorite = input.favorite;
  if (input.pinned !== undefined) patch.pinned = input.pinned;
  if (input.attachments !== undefined) patch.attachments = input.attachments;

  await db.journal_entries.update(id, patch);
  await enqueueSync("journal_entries", id, "upsert");
}

export async function deleteJournalEntry(id: string): Promise<void> {
  await db.journal_entries.update(id, {
    deleted_at: nowIso(),
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("journal_entries", id, "delete");
}
