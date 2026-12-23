import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
    theme: 'light' | 'dark' | 'system';
    wordWrap: boolean;
    zoom: number;
    showStatusBar: boolean;
    fontFamily: string;
    fontSize: number;
    autoSave: boolean;
    autoSaveDelay: number;
    showFindReplace: boolean;
    renderMarkdown: boolean;
    /** Formatting toolbar under the menu row. */
    showToolbar: boolean;
    /** Look for a new version on launch and every few hours. */
    autoCheckUpdates: boolean;
    /** Dock icon and in-app logo. */
    appIcon: 'classic' | 'salma';
    /** File explorer sidebar. */
    showExplorer: boolean;
    explorerRoot: string | null;
    explorerExpanded: string[];
    explorerWidth: number;
    /** The app File Explorer → Open in Terminal uses: 'auto' for the Mac's
     *  default terminal, or one picked in Settings. */
    terminalApp: string;
    findReplaceMode: 'find' | 'replace';

    setTheme: (theme: 'light' | 'dark' | 'system') => void;
    toggleWordWrap: () => void;
    setZoom: (zoom: number) => void;
    zoomIn: () => void;
    zoomOut: () => void;
    resetZoom: () => void;
    toggleStatusBar: () => void;
    setFontFamily: (font: string) => void;
    setFontSize: (size: number) => void;
    toggleAutoSave: () => void;
    toggleRenderMarkdown: () => void;
    toggleToolbar: () => void;
    toggleAutoCheckUpdates: () => void;
    setAppIcon: (icon: 'classic' | 'salma') => void;
    toggleExplorer: () => void;
    setExplorerRoot: (root: string | null) => void;
    setExplorerExpanded: (paths: string[]) => void;
    setExplorerWidth: (px: number) => void;
    setTerminalApp: (app: string) => void;
    setAutoSaveDelay: (ms: number) => void;
    toggleFindReplace: (mode?: 'find' | 'replace') => void;
    closeFindReplace: () => void;
    isSettingsOpen: boolean;
    toggleSettings: () => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            theme: 'system',
            wordWrap: true,
            zoom: 100,
            showStatusBar: true,
            fontFamily: 'SF Mono, Menlo, Consolas, monospace',
            fontSize: 14,
            autoSave: true,
            autoSaveDelay: 800,
            showFindReplace: false,
            renderMarkdown: true,
            showToolbar: true,
            autoCheckUpdates: true,
            appIcon: 'classic',
            showExplorer: true,
            explorerRoot: null,
            terminalApp: 'auto',
            explorerExpanded: [],
            explorerWidth: 240,
            findReplaceMode: 'find',
            isSettingsOpen: false,

            setTheme: (theme) => set({ theme }),
            toggleWordWrap: () => set((s) => ({ wordWrap: !s.wordWrap })),
            setZoom: (zoom) => set({ zoom: Math.max(50, Math.min(500, zoom)) }),
            zoomIn: () => set((s) => ({ zoom: Math.min(500, s.zoom + 10) })),
            zoomOut: () => set((s) => ({ zoom: Math.max(50, s.zoom - 10) })),
            resetZoom: () => set({ zoom: 100 }),
            toggleStatusBar: () => set((s) => ({ showStatusBar: !s.showStatusBar })),
            setFontFamily: (fontFamily) => set({ fontFamily }),
            setFontSize: (fontSize) => set({ fontSize: Math.max(8, Math.min(300, fontSize)) }),
            toggleAutoSave: () => set((s) => ({ autoSave: !s.autoSave })),
            toggleRenderMarkdown: () => set((s) => ({ renderMarkdown: !s.renderMarkdown })),
            toggleToolbar: () => set((s) => ({ showToolbar: !s.showToolbar })),
            toggleAutoCheckUpdates: () => set((s) => ({ autoCheckUpdates: !s.autoCheckUpdates })),
            setAppIcon: (appIcon) => set({ appIcon }),
            toggleExplorer: () => set((s) => ({ showExplorer: !s.showExplorer })),
            setExplorerRoot: (explorerRoot) => set({ explorerRoot, explorerExpanded: [], showExplorer: true }),
            setExplorerExpanded: (explorerExpanded) => set({ explorerExpanded }),
            setTerminalApp: (terminalApp) => set({ terminalApp }),
            setExplorerWidth: (px) => set({ explorerWidth: Math.round(Math.max(160, Math.min(520, px))) }),
            setAutoSaveDelay: (autoSaveDelay) =>
                set({ autoSaveDelay: Math.max(200, Math.min(10000, autoSaveDelay)) }),
            toggleFindReplace: (mode) =>
                set((s) => {
                    if (s.showFindReplace && s.findReplaceMode === (mode || 'find')) {
                        return { showFindReplace: false };
                    }
                    return { showFindReplace: true, findReplaceMode: mode || 'find' };
                }),
            closeFindReplace: () => set({ showFindReplace: false }),
            toggleSettings: () => set((s) => ({ isSettingsOpen: !s.isSettingsOpen })),
        }),
        {
            name: 'notepadmac-settings',
            // 1: Open in Terminal follows the default terminal. 2.9.0 stored
            // 'Terminal' for everyone before there was a default to follow.
            version: 1,
            migrate: (persisted, version) => {
                const state = (persisted ?? {}) as Partial<SettingsState>;
                if (version < 1 && state.terminalApp === 'Terminal') state.terminalApp = 'auto';
                return state as SettingsState;
            },
            // Transient UI state stays out of storage.
            partialize: (s) => ({
                theme: s.theme,
                wordWrap: s.wordWrap,
                zoom: s.zoom,
                showStatusBar: s.showStatusBar,
                fontFamily: s.fontFamily,
                fontSize: s.fontSize,
                autoSave: s.autoSave,
                autoSaveDelay: s.autoSaveDelay,
                renderMarkdown: s.renderMarkdown,
                showToolbar: s.showToolbar,
                autoCheckUpdates: s.autoCheckUpdates,
                appIcon: s.appIcon,
                showExplorer: s.showExplorer,
                explorerRoot: s.explorerRoot,
                explorerExpanded: s.explorerExpanded,
                explorerWidth: s.explorerWidth,
                terminalApp: s.terminalApp,
            }),
        }
    )
);
