"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Flame,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { createId, db } from "@/lib/db";
import { formatShortDate, formatTimestamp, toDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  JOURNAL_TEMPLATES,
  calculateJournalStreak,
  countWords,
} from "@/features/journal/journal-constants";
import {
  createJournalEntry,
  deleteJournalEntry,
  updateJournalEntry,
} from "@/features/journal/journal-service";
import { toast } from "@/stores/toast-store";
import type { JournalAttachment, JournalEntry, JournalMood } from "@/types";

interface FeelingOption {
  mood: JournalMood;
  label: string;
  emoji: string;
}

const FEELING_OPTIONS: FeelingOption[] = [
  { mood: "energized", label: "Good", emoji: "😄" },
  { mood: "tired", label: "Bad", emoji: "😔" },
  { mood: "grateful", label: "Great", emoji: "😊" },
  { mood: "calm", label: "Okay", emoji: "😐" },
  { mood: "stressed", label: "Awful", emoji: "😣" },
];

const QUICK_FEELING_TAGS = [
  "Calm",
  "Motivated",
  "Grateful",
  "Chill",
  "Curious",
  "Satisfied",
  "Comfortable",
];

function getFeelingMeta(mood: JournalMood): FeelingOption {
  return (
    FEELING_OPTIONS.find((o) => o.mood === mood) ?? {
      mood,
      label: mood.charAt(0).toUpperCase() + mood.slice(1),
      emoji: "😊",
    }
  );
}

type SpeechRecognitionCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function JournalView() {
  const todayKey = React.useMemo(() => toDateKey(), []);

  // Toggle between the calm centered Composer (default) and History Library
  const [view, setView] = React.useState<"compose" | "history">("compose");

  // Composer state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("Gratitude Journal");
  const [mood, setMood] = React.useState<JournalMood>("grateful");
  const [content, setContent] = React.useState("");
  const [tags, setTags] = React.useState<string[]>([]);
  const [customTag, setCustomTag] = React.useState("");
  const [showCustomTag, setShowCustomTag] = React.useState(false);
  const [template, setTemplate] = React.useState<"blank" | "morning" | "evening">("blank");
  const [favorite, setFavorite] = React.useState(false);
  const [attachments, setAttachments] = React.useState<JournalAttachment[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [listening, setListening] = React.useState(false);

  // History state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [deletingEntry, setDeletingEntry] = React.useState<JournalEntry | null>(null);

  const imageInputRef = React.useRef<HTMLInputElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const recognitionRef = React.useRef<InstanceType<SpeechRecognitionCtor> | null>(null);

  const entries = useLiveQuery(async () => {
    const list = await db.journal_entries.filter((e) => !e.deleted_at).toArray();
    return list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, []);

  const streak = React.useMemo(
    () => calculateJournalStreak(entries ?? [], todayKey),
    [entries, todayKey]
  );

  const filteredEntries = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (entries ?? []).filter((e) => {
      if (favoritesOnly && !e.favorite) return false;
      if (q) {
        const hay = `${e.title} ${e.content} ${(e.tags ?? []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, searchQuery, favoritesOnly]);

  const wordCount = React.useMemo(() => countWords(content), [content]);

  const toggleTag = (tag: string) => {
    const clean = tag.trim().toLowerCase();
    setTags((prev) =>
      prev.includes(clean) ? prev.filter((t) => t !== clean) : [...prev, clean]
    );
  };

  const addCustomTag = () => {
    const clean = customTag.trim().toLowerCase().replace(/^#/, "");
    if (!clean) {
      setShowCustomTag(false);
      return;
    }
    if (!tags.includes(clean)) setTags((prev) => [...prev, clean]);
    setCustomTag("");
    setShowCustomTag(false);
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      if (file.size > 2 * 1024 * 1024) {
        toast("File too large", {
          description: `${file.name} exceeds 2MB.`,
          variant: "error",
        });
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setAttachments((prev) => [
            ...prev,
            {
              id: createId(),
              name: file.name,
              type: file.type,
              dataUrl: reader.result as string,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const toggleDictation = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      toast("Voice input unavailable", {
        description: "Your browser doesn't support Speech Recognition.",
        variant: "error",
      });
      return;
    }
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const transcript = event.results[lastIdx]?.[0]?.transcript ?? "";
      if (transcript) {
        setContent((prev) => (prev ? `${prev.trimEnd()} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const resetComposer = (tpl: "blank" | "morning" | "evening" = "blank") => {
    setEditingId(null);
    setTemplate(tpl);
    setMood("grateful");
    setFavorite(false);
    setAttachments([]);
    if (tpl === "blank") {
      setTitle("Gratitude Journal");
      setContent("");
      setTags([]);
    } else {
      setTitle(JOURNAL_TEMPLATES[tpl].title);
      setContent(JOURNAL_TEMPLATES[tpl].content);
      setTags([tpl]);
    }
    setView("compose");
  };

  const openEntryForEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setMood(entry.mood);
    setContent(entry.content);
    setTags(entry.tags ?? []);
    setTemplate(entry.template);
    setFavorite(Boolean(entry.favorite));
    setAttachments(entry.attachments ?? []);
    setView("compose");
  };

  const handleSave = async () => {
    if (!content.trim() && tags.length === 0) {
      toast("Write a quick reflection first", { variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const finalTitle =
        title.trim() || `Reflection · ${formatShortDate(todayKey)}`;
      if (editingId) {
        await updateJournalEntry(editingId, {
          title: finalTitle,
          content,
          mood,
          template,
          tags,
          favorite,
          attachments,
        });
        toast("Journal entry updated", { variant: "success" });
      } else {
        await createJournalEntry({
          title: finalTitle,
          content,
          mood,
          date: todayKey,
          template,
          tags,
          favorite,
          attachments,
        });
        toast("Journal entry saved", {
          description: `${getFeelingMeta(mood).emoji} ${getFeelingMeta(mood).label}`,
          variant: "success",
        });
      }
      resetComposer("blank");
      setView("history");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="journal-forest mx-auto w-full max-w-xl py-2 sm:py-4">
      {/* Soft rounded emerald glass canvas container matching the screenshot */}
      <div className="eos-surface relative space-y-5 rounded-[2rem] p-5 sm:p-7">
        {/* Top circular navigation bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label={view === "compose" ? "View past entries" : "Back to journal"}
            title={view === "compose" ? "View past entries" : "Back to journal"}
            onClick={() => setView((v) => (v === "compose" ? "history" : "compose"))}
            className="eos-btn-raised flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-transform hover:scale-105"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="eos-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-muted-foreground">
              <Flame className="h-3.5 w-3.5 text-emerald-500 dark:text-[#34D399]" />
              {streak}d streak
            </span>
          </div>

          <button
            type="button"
            aria-label={view === "compose" ? "Clear entry" : "New entry"}
            title={view === "compose" ? "Clear & view library" : "New entry"}
            onClick={() => {
              if (view === "compose") {
                resetComposer("blank");
                setView("history");
              } else {
                resetComposer("blank");
              }
            }}
            className="eos-btn-raised flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-transform hover:scale-105"
          >
            {view === "compose" ? (
              <X className="h-4.5 w-4.5" />
            ) : (
              <Plus className="h-4.5 w-4.5" />
            )}
          </button>
        </div>

        {view === "compose" ? (
          <>
            {/* Header title & subtitle */}
            <div className="space-y-1 pt-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    aria-label="Journal title"
                    className="w-full bg-transparent text-2xl font-semibold tracking-tight text-foreground focus:outline-none sm:text-[26px]"
                  />
                  <p className="text-sm text-muted-foreground">
                    Write about your good things
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={favorite}
                  aria-label="Toggle favorite"
                  onClick={() => setFavorite((v) => !v)}
                  className={cn(
                    "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all",
                    favorite
                      ? "border-amber-400/40 bg-amber-400/15 text-amber-400"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Star className={cn("h-4 w-4", favorite && "fill-current")} />
                </button>
              </div>

              {/* Optional template pills */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {(
                  [
                    { id: "blank", label: "Gratitude" },
                    { id: "morning", label: "Morning" },
                    { id: "evening", label: "Evening" },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => resetComposer(tpl.id)}
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-medium transition-all",
                      template === tpl.id
                        ? "bg-primary/20 text-primary border border-primary/35"
                        : "eos-inset text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Card 1: How are you feeling now? */}
            <section className="journal-forest-editor space-y-4 rounded-[1.5rem] p-5">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                How are you feeling now?
              </h2>
              <div className="grid grid-cols-5 gap-2">
                {FEELING_OPTIONS.map((opt) => {
                  const selected = mood === opt.mood;
                  return (
                    <button
                      key={opt.mood}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setMood(opt.mood)}
                      className="flex flex-col items-center gap-2 focus-visible:outline-none group"
                    >
                      <span
                        className={cn(
                          "flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full text-2xl sm:text-[26px] transition-all duration-150",
                          selected
                            ? "scale-105 bg-primary/20 ring-2 ring-primary shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                            : "eos-inset opacity-85 group-hover:opacity-100 group-hover:scale-105"
                        )}
                      >
                        <span role="img" aria-hidden="true">
                          {opt.emoji}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "text-[11px] transition-colors",
                          selected
                            ? "font-semibold text-foreground"
                            : "font-medium text-muted-foreground"
                        )}
                      >
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Card 2: Write a summary of your day */}
            <section className="journal-forest-editor space-y-4 rounded-[1.5rem] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Write a summary of your day
                </h2>
                {wordCount > 0 && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {wordCount} {wordCount === 1 ? "word" : "words"}
                  </span>
                )}
              </div>

              <textarea
                placeholder="Start writing"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                aria-label="Journal summary"
                className="min-h-[150px] w-full resize-y bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />

              {/* Feeling tag pills */}
              <div className="flex flex-wrap gap-2">
                {QUICK_FEELING_TAGS.map((label) => {
                  const key = label.toLowerCase();
                  const selected = tags.includes(key);
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleTag(label)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-all",
                        selected
                          ? "border-primary/45 bg-primary/20 text-foreground"
                          : "border-border/80 bg-transparent text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}

                {tags
                  .filter(
                    (t) =>
                      !QUICK_FEELING_TAGS.some((q) => q.toLowerCase() === t)
                  )
                  .map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/45 bg-primary/20 px-3 py-1 text-xs font-medium text-foreground"
                    >
                      {t}
                      <X className="h-3 w-3 opacity-75" />
                    </button>
                  ))}

                {showCustomTag ? (
                  <input
                    type="text"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addCustomTag();
                      }
                      if (e.key === "Escape") setShowCustomTag(false);
                    }}
                    onBlur={addCustomTag}
                    placeholder="Tag..."
                    autoFocus
                    className="h-7 w-24 rounded-full border border-primary/40 bg-transparent px-2.5 text-xs text-foreground focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCustomTag(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-border/80 px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                    Tag
                  </button>
                )}
              </div>

              {/* Media toolbar: Image, Attachment, Voice */}
              <div className="flex items-center gap-2.5 pt-1">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleFiles}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.doc,.docx,image/*"
                  multiple
                  className="hidden"
                  onChange={handleFiles}
                />

                <button
                  type="button"
                  title="Attach image"
                  aria-label="Attach image"
                  onClick={() => imageInputRef.current?.click()}
                  className="eos-btn-raised flex h-10 w-10 items-center justify-center rounded-full text-foreground/90 transition-transform hover:scale-105"
                >
                  <ImageIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Attach file"
                  aria-label="Attach file"
                  onClick={() => fileInputRef.current?.click()}
                  className="eos-btn-raised flex h-10 w-10 items-center justify-center rounded-full text-foreground/90 transition-transform hover:scale-105"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title={listening ? "Stop voice note" : "Dictate voice note"}
                  aria-label={listening ? "Stop voice note" : "Dictate voice note"}
                  aria-pressed={listening}
                  onClick={toggleDictation}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full transition-all hover:scale-105",
                    listening
                      ? "bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)] animate-pulse"
                      : "eos-btn-raised text-foreground/90"
                  )}
                >
                  {listening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Attachment chips */}
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="eos-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-foreground"
                    >
                      <Paperclip className="h-3 w-3 text-primary" />
                      <span className="max-w-[140px] truncate">{att.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${att.name}`}
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((a) => a.id !== att.id)
                          )
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Bottom pill CTA button */}
            <div className="flex items-center gap-2 pt-1">
              {editingId && (
                <button
                  type="button"
                  aria-label="Delete entry"
                  onClick={() => {
                    const entry = (entries ?? []).find((e) => e.id === editingId);
                    if (entry) setDeletingEntry(entry);
                  }}
                  className="eos-btn-raised flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="eos-btn-primary flex h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold tracking-tight disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Continue"}
              </button>
            </div>
          </>
        ) : (
          /* Past Entries Library View */
          <div className="space-y-4">
            <div className="space-y-0.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Your Reflections
              </h1>
              <p className="text-sm text-muted-foreground">
                {entries?.length ?? 0}{" "}
                {(entries?.length ?? 0) === 1 ? "entry" : "entries"} saved privately on this device.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search reflections..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 rounded-full h-9 text-xs"
                />
              </div>
              <button
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((v) => !v)}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all",
                  favoritesOnly
                    ? "border-amber-400/40 bg-amber-400/15 text-amber-400"
                    : "eos-inset border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Star className={cn("h-3.5 w-3.5", favoritesOnly && "fill-current")} />
                Fav
              </button>
            </div>

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {entries === undefined ? (
                <div className="h-24 animate-pulse rounded-2xl bg-muted/40" />
              ) : filteredEntries.length === 0 ? (
                <div className="journal-forest-editor rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {entries.length === 0
                      ? "No journal entries yet."
                      : "No entries match your search."}
                  </p>
                  <button
                    type="button"
                    onClick={() => resetComposer("blank")}
                    className="eos-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Write your first entry
                  </button>
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const feeling = getFeelingMeta(entry.mood);
                  return (
                    <div
                      key={entry.id}
                      className="journal-forest-editor flex items-start gap-3 rounded-2xl p-4 transition-all hover:border-primary/40"
                    >
                      <button
                        type="button"
                        onClick={() => openEntryForEdit(entry)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xl">
                          {feeling.emoji}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {entry.title}
                            </p>
                            {entry.favorite && (
                              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                            )}
                          </div>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {entry.content || "No summary written."}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-muted-foreground/85">
                            <span>{formatTimestamp(entry.updated_at)}</span>
                            <span>·</span>
                            <span>{feeling.label}</span>
                            {(entry.tags ?? []).slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="rounded-full bg-primary/12 px-2 py-0.5 text-primary"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${entry.title}`}
                        onClick={() => setDeletingEntry(entry)}
                        className="rounded-lg p-1.5 text-muted-foreground/70 hover:bg-destructive/15 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deletingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingEntry(null);
        }}
        title="Delete journal entry?"
        description={
          deletingEntry
            ? `This will remove "${deletingEntry.title}" from this device.`
            : ""
        }
        confirmLabel="Delete entry"
        onConfirm={async () => {
          if (!deletingEntry) return;
          await deleteJournalEntry(deletingEntry.id);
          if (editingId === deletingEntry.id) resetComposer("blank");
          toast("Entry deleted");
          setDeletingEntry(null);
        }}
      />
    </div>
  );
}
