import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface Tab {
  id: string;
  title: string;
  filePath: string | null;
  content: string;
  isDirty: boolean;
  encoding: string;
  lineEnding: string;
  cursorLine: number;
  cursorCol: number;
  scrollTop: number;
  lastSavedAt: number | null;
  /** Restored with unsaved edits, but the file changed on disk meanwhile. */
  diskChanged?: boolean;
}

interface EditorState {
  tabs: Tab[];
  activeTabId: string;
  /** Most-recently-closed first, capped. Drives Cmd+Shift+T. */
  closedTabs: Tab[];

  // Actions
  addTab: (tab?: Partial<Tab>) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateContent: (id: string, content: string) => void;
  updateCursor: (id: string, line: number, col: number) => void;
  /** One edit from the editor: new text (if it changed) and the cursor, in a single update. */
  applyEditorChange: (id: string, content: string | null, line: number, col: number) => void;
  updateScrollTop: (id: string, scrollTop: number) => void;
  setFilePath: (id: string, path: string, title: string) => void;
  setClean: (id: string) => void;
  /** A file or folder was renamed: tabs inside it follow. */
  pathMoved: (from: string, to: string) => void;
  /** A file or folder went to the Trash: its saved tabs close; tabs with
   *  unsaved edits stay open, no longer tied to a file. */
  pathRemoved: (path: string) => void;
  markSaved: (id: string, savedContent: string) => void;
  setEncoding: (id: string, encoding: string) => void;
  setLineEnding: (id: string, lineEnding: string) => void;
  getActiveTab: () => Tab | undefined;
  saveSession: () => void;
  loadSession: () => Promise<void>;
  /** Answers the "changed on disk" notice: take the file, or keep the edits. */
  resolveDiskChange: (id: string, choice: 'reload' | 'keep') => Promise<void>;
  reopenClosedTab: () => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;
  openFileInTab: (file: {
    title: string;
    filePath: string;
    content: string;
    encoding: string;
    lineEnding: string;
  }) => void;
}

let sessionSaveTimer: ReturnType<typeof setTimeout> | null = null;
/** No saving until the saved session has been read, or the empty start-up
 *  tab would overwrite it (and its backups) before it could be restored. */
let sessionReady = false;
/** Each tab's text as last written to its backup file, to skip rewriting
 *  backups that haven't changed. */
const backedUp = new Map<string, string>();
/** Saves run one after another, never overlapping. */
let saveChain: Promise<void> = Promise.resolve();

interface StoredTab {
  id: string;
  title: string;
  file_path: string | null;
  content?: string | null;
  is_dirty: boolean;
  encoding: string;
  line_ending: string;
  cursor_line: number;
  cursor_col: number;
  scroll_top: number;
  has_backup: boolean;
  changed_on_disk?: boolean;
}

/** Untitled tabs with text and files with unsaved edits are backed up; a
 *  saved file is simply read from disk again next launch. */
function needsBackup(tab: Tab) {
  return tab.filePath ? tab.isDirty : tab.content.length > 0;
}

async function writeSession(tabs: Tab[], activeTabId: string) {
  const sent = new Map<string, string>();
  const payload: StoredTab[] = tabs.map((t) => {
    const backup = needsBackup(t);
    let content: string | null = null;
    if (backup && backedUp.get(t.id) !== t.content) {
      content = t.content;
      sent.set(t.id, t.content);
    }
    return {
      id: t.id,
      title: t.title,
      file_path: t.filePath,
      content,
      is_dirty: t.isDirty,
      encoding: t.encoding,
      line_ending: t.lineEnding,
      cursor_line: t.cursorLine,
      cursor_col: t.cursorCol,
      scroll_top: t.scrollTop,
      has_backup: backup,
    };
  });
  await invoke('save_session', { session: { tabs: payload, active_tab_id: activeTabId } });
  // Only after the write succeeded; a failed save resends next time.
  for (const [id, content] of sent) backedUp.set(id, content);
  const live = new Set(tabs.map((t) => t.id));
  for (const id of backedUp.keys()) if (!live.has(id)) backedUp.delete(id);
}

/**
 * Saves the session now instead of after the debounce. Used before quitting
 * and when the window loses focus.
 */
export function flushSession(): Promise<void> {
  if (sessionSaveTimer) {
    clearTimeout(sessionSaveTimer);
    sessionSaveTimer = null;
  }
  if (!sessionReady) return saveChain;
  saveChain = saveChain
    .then(() => {
      const { tabs, activeTabId } = useEditorStore.getState();
      return writeSession(tabs, activeTabId);
    })
    .catch((err) => console.error('Failed to save session:', err));
  return saveChain;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

/**
 * Windows Notepad numbering: the first scratch tab is "Untitled", the next
 * free slot after that is "Untitled 2", "Untitled 3", ... Numbers are reused
 * once a tab closes, so you never drift up to "Untitled 47".
 */
function nextUntitledTitle(existing: Tab[]): string {
  const taken = new Set<number>();
  for (const tab of existing) {
    if (tab.title === 'Untitled') {
      taken.add(1);
      continue;
    }
    const match = /^Untitled (\d+)$/.exec(tab.title);
    if (match) taken.add(parseInt(match[1], 10));
  }
  let n = 1;
  while (taken.has(n)) n += 1;
  return n === 1 ? 'Untitled' : `Untitled ${n}`;
}

/**
 * Sessions saved before tab numbering existed hold several tabs all called
 * "Untitled". Hand the duplicates the next free slot on load so a restored
 * window doesn't come back with eight identical tabs.
 */
function renumberUntitled(tabs: Tab[]): Tab[] {
  const claimed = new Set<number>();
  const numberOf = (title: string): number | null => {
    if (title === 'Untitled') return 1;
    const match = /^Untitled (\d+)$/.exec(title);
    return match ? parseInt(match[1], 10) : null;
  };

  // First pass: every untitled tab keeps its number if nothing else took it.
  const claims = tabs.map((tab) => {
    if (tab.filePath) return null;
    const n = numberOf(tab.title);
    if (n === null || claimed.has(n)) return null;
    claimed.add(n);
    return n;
  });

  // Second pass: the leftovers fill the gaps.
  return tabs.map((tab, i) => {
    if (tab.filePath || claims[i] !== null) return tab;
    if (numberOf(tab.title) === null) return tab;
    let n = 1;
    while (claimed.has(n)) n += 1;
    claimed.add(n);
    return { ...tab, title: n === 1 ? 'Untitled' : `Untitled ${n}` };
  });
}

function createDefaultTab(overrides?: Partial<Tab>, existing: Tab[] = []): Tab {
  return {
    id: generateId(),
    title: nextUntitledTitle(existing),
    filePath: null,
    content: '',
    isDirty: false,
    encoding: 'UTF-8',
    lineEnding: 'LF',
    cursorLine: 1,
    cursorCol: 1,
    scrollTop: 0,
    lastSavedAt: null,
    ...overrides,
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [createDefaultTab()],
  activeTabId: '',
  closedTabs: [],

  addTab: (overrides) => {
    const newTab = createDefaultTab(overrides, get().tabs);
    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
    get().saveSession();
  },

  closeTab: (id) => {
    const state = get();
    const idx = state.tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;

    const closed = state.tabs[idx];
    const newTabs = state.tabs.filter((t) => t.id !== id);

    // Worth reopening only if there was something in it. An untouched scratch
    // tab would just be noise in the history.
    if (closed.filePath || closed.content.length > 0) {
      set({ closedTabs: [closed, ...state.closedTabs].slice(0, 10) });
    }

    if (newTabs.length === 0) {
      // Always keep at least one tab
      const fresh = createDefaultTab();
      set({ tabs: [fresh], activeTabId: fresh.id });
    } else {
      let newActive = state.activeTabId;
      if (state.activeTabId === id) {
        // Switch to nearest tab
        const newIdx = Math.min(idx, newTabs.length - 1);
        newActive = newTabs[newIdx].id;
      }
      set({ tabs: newTabs, activeTabId: newActive });
    }
    get().saveSession();
  },

  setActiveTab: (id) => {
    set({ activeTabId: id });
    get().saveSession();
  },

  updateContent: (id, content) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, content, isDirty: true } : t
      ),
    }));
    get().saveSession();
  },


  reopenClosedTab: () => {
    const [restored, ...rest] = get().closedTabs;
    if (!restored) return;
    // A fresh id, so reopening the same tab twice doesn't collide.
    const tab: Tab = { ...restored, id: generateId() };
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
      closedTabs: rest,
    }));
    get().saveSession();
  },

  reorderTabs: (fromIndex, toIndex) => {
    set((state) => {
      const { length } = state.tabs;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 || fromIndex >= length ||
        toIndex < 0 || toIndex >= length
      ) {
        return state;
      }
      const tabs = [...state.tabs];
      const [moved] = tabs.splice(fromIndex, 1);
      tabs.splice(toIndex, 0, moved);
      return { tabs };
    });
    get().saveSession();
  },

  /** Opening a file already on screen focuses it instead of duplicating it. */
  openFileInTab: (file) => {
    const existing = get().tabs.find((t) => t.filePath === file.filePath);
    if (existing) {
      set({ activeTabId: existing.id });
      get().saveSession();
      return;
    }
    get().addTab({
      title: file.title,
      filePath: file.filePath,
      content: file.content,
      encoding: file.encoding,
      lineEnding: file.lineEnding,
      isDirty: false,
    });
  },



  applyEditorChange: (id, content, line, col) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? content === null
            ? { ...t, cursorLine: line, cursorCol: col }
            : { ...t, content, isDirty: true, cursorLine: line, cursorCol: col }
          : t
      ),
    }));
    if (content !== null) get().saveSession();
  },

  updateCursor: (id, line, col) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, cursorLine: line, cursorCol: col } : t
      ),
    }));
  },

  updateScrollTop: (id, scrollTop) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, scrollTop } : t
      ),
    }));
  },

  setFilePath: (id, path, title) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, filePath: path, title } : t
      ),
    }));
    get().saveSession();
  },

  pathMoved: (from, to) => {
    const inside = (p: string | null) => !!p && (p === from || p.startsWith(from + '/'));
    if (!get().tabs.some((t) => inside(t.filePath))) return;
    set((state) => ({
      tabs: state.tabs.map((t) => {
        if (!inside(t.filePath)) return t;
        const filePath = to + t.filePath!.slice(from.length);
        return { ...t, filePath, title: filePath.slice(filePath.lastIndexOf('/') + 1) };
      }),
    }));
    get().saveSession();
  },

  pathRemoved: (path) => {
    const inside = (p: string | null) => !!p && (p === path || p.startsWith(path + '/'));
    const affected = get().tabs.filter((t) => inside(t.filePath));
    if (affected.length === 0) return;
    for (const t of affected) if (!t.isDirty) get().closeTab(t.id);
    set((state) => ({
      tabs: state.tabs.map((t) => (inside(t.filePath) ? { ...t, filePath: null, isDirty: true } : t)),
    }));
    get().saveSession();
  },

  setClean: (id) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, isDirty: false, lastSavedAt: Date.now() } : t
      ),
    }));
    get().saveSession();
  },

  /**
   * Clear the dirty flag only if the buffer still matches what we wrote.
   * Keystrokes that landed mid-write keep the tab dirty for the next pass.
   */
  markSaved: (id, savedContent) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? { ...t, isDirty: t.content !== savedContent, lastSavedAt: Date.now() }
          : t
      ),
    }));
    get().saveSession();
  },

  setEncoding: (id, encoding) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, encoding } : t
      ),
    }));
    get().saveSession();
  },

  setLineEnding: (id, lineEnding) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, lineEnding } : t
      ),
    }));
    get().saveSession();
  },

  getActiveTab: () => {
    const state = get();
    return state.tabs.find((t) => t.id === state.activeTabId);
  },

  saveSession: () => {
    // The timer is kept outside the store: a timer handle is not UI state, and
    // setting it in the store would re-render every subscriber per keystroke.
    if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
    sessionSaveTimer = setTimeout(() => void flushSession(), 500);
  },

  loadSession: async () => {
    try {
      const session = await invoke<{ tabs: StoredTab[]; active_tab_id: string } | null>('load_session');

      if (session && session.tabs.length > 0) {
        const tabs = renumberUntitled(session.tabs.map((t) => ({
          id: t.id,
          title: t.title,
          filePath: t.file_path,
          content: t.content ?? '',
          isDirty: t.is_dirty,
          encoding: t.encoding,
          lineEnding: t.line_ending,
          cursorLine: t.cursor_line,
          cursorCol: t.cursor_col,
          scrollTop: t.scroll_top,
          lastSavedAt: null,
          diskChanged: t.changed_on_disk ?? false,
        })));
        // What is already in a backup file needn't be written again.
        for (const t of session.tabs) {
          if (t.has_backup) backedUp.set(t.id, t.content ?? '');
        }
        const active = tabs.some((t) => t.id === session.active_tab_id)
          ? session.active_tab_id
          : tabs[0].id;
        set({ tabs, activeTabId: active });
      } else {
        // Initialize with first tab's id
        const state = get();
        if (state.tabs.length > 0 && !state.activeTabId) {
          set({ activeTabId: state.tabs[0].id });
        }
      }
    } catch (err) {
      console.error('Failed to load session:', err);
      const state = get();
      if (state.tabs.length > 0) {
        set({ activeTabId: state.tabs[0].id });
      }
    } finally {
      sessionReady = true;
      // Write the session back in the new layout (and pick up anything typed
      // while it loaded).
      get().saveSession();
    }
  },

  resolveDiskChange: async (id, choice) => {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab?.filePath) return;
    if (choice === 'keep') {
      await invoke('acknowledge_disk_change', { path: tab.filePath });
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === id ? { ...t, diskChanged: false } : t)),
      }));
    } else {
      const file = await invoke<{ content: string; encoding: string; line_ending: string }>(
        'read_file',
        { path: tab.filePath }
      );
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === id
            ? {
                ...t,
                content: file.content,
                encoding: file.encoding,
                lineEnding: file.line_ending,
                isDirty: false,
                diskChanged: false,
              }
            : t
        ),
      }));
    }
    get().saveSession();
  },
}));
