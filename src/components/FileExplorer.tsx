import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { ask } from '@tauri-apps/plugin-dialog';
import { useEditorStore } from '../stores/editorStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useFileOperations } from '../hooks/useFileOperations';
import { TERMINAL_NAMES, useDefaultTerminal } from '../hooks/useDefaultTerminal';
import './FileExplorer.css';

interface Entry {
    name: string;
    path: string;
    is_dir: boolean;
}

type Kind = 'file' | 'folder';

const parentOf = (path: string) => path.slice(0, Math.max(path.lastIndexOf('/'), 1));
const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1) || path;

const svg = (children: React.ReactNode, size = 14) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
    </svg>
);
const IconChevron = () => svg(<path d="m9 18 6-6-6-6" />, 12);
const IconFolder = () => svg(<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />);
const IconFile = () => svg(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></>);
const IconNewFile = () => svg(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M9 15h6" /><path d="M12 12v6" /></>, 15);
const IconNewFolder = () => svg(<><path d="M12 10v6" /><path d="M9 13h6" /><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></>, 15);
const IconRefresh = () => svg(<><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></>, 15);
const IconFolderOpen = () => svg(<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />, 15);

/**
 * The left sidebar: one folder, shown as a tree. Click a file to open it;
 * create files and folders with the header buttons or by right-clicking.
 */
export const FileExplorer: React.FC = () => {
    const show = useSettingsStore((s) => s.showExplorer);
    const root = useSettingsStore((s) => s.explorerRoot);
    const expandedList = useSettingsStore((s) => s.explorerExpanded);
    const width = useSettingsStore((s) => s.explorerWidth);
    const activePath = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.filePath ?? null);
    // Saving a file somewhere new can add it to the tree.
    const tabPaths = useEditorStore((s) => s.tabs.map((t) => t.filePath ?? '').join('\n'));
    const { openPath, handleOpenFolder } = useFileOperations();

    const [children, setChildren] = useState<Record<string, Entry[]>>({});
    const [rootError, setRootError] = useState<string | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [creating, setCreating] = useState<{ dir: string; kind: Kind } | null>(null);
    const [error, setError] = useState<string | null>(null);
    /** The right-click menu: for an entry, or for the folder's empty space (entry null). */
    const [menu, setMenu] = useState<{ x: number; y: number; dir: string; entry: Entry | null } | null>(null);
    const [renaming, setRenaming] = useState<string | null>(null);
    const terminalApp = useSettingsStore((s) => s.terminalApp);
    const defaultTerminal = useDefaultTerminal(show && !!root && terminalApp === 'auto');
    const terminalName = terminalApp === 'auto' ? defaultTerminal : (TERMINAL_NAMES[terminalApp] ?? terminalApp);
    const expanded = new Set(expandedList);

    const load = useCallback(async (dir: string) => {
        const entries = await invoke<Entry[]>('list_dir', { path: dir });
        setChildren((c) => ({ ...c, [dir]: entries }));
        return entries;
    }, []);

    /** Reloads the root and every open folder; forgets folders that are gone. */
    const refresh = useCallback(async () => {
        if (!root) return;
        try {
            await load(root);
            setRootError(null);
        } catch (e) {
            setRootError(String(e));
            return;
        }
        const { explorerExpanded, setExplorerExpanded } = useSettingsStore.getState();
        const alive: string[] = [];
        for (const dir of explorerExpanded) {
            if (!dir.startsWith(root + '/')) continue;
            try {
                await load(dir);
                alive.push(dir);
            } catch {
                /* deleted or renamed outside the app */
            }
        }
        if (alive.length !== explorerExpanded.length) setExplorerExpanded(alive);
    }, [root, load]);

    useEffect(() => {
        setChildren({});
        setSelected(null);
        setCreating(null);
        void refresh();
    }, [root]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        void refresh();
    }, [tabPaths]); // eslint-disable-line react-hooks/exhaustive-deps

    // Pick up changes made in Finder when coming back to the app.
    useEffect(() => {
        const onFocus = () => void refresh();
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
    }, [refresh]);

    useEffect(() => {
        if (!menu) return;
        const close = () => setMenu(null);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
        };
        window.addEventListener('mousedown', close);
        window.addEventListener('blur', close);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('mousedown', close);
            window.removeEventListener('blur', close);
            window.removeEventListener('keydown', onKey);
        };
    }, [menu]);

    const setExpanded = (dir: string, open: boolean) => {
        const next = new Set(useSettingsStore.getState().explorerExpanded);
        if (open) next.add(dir);
        else next.delete(dir);
        useSettingsStore.getState().setExplorerExpanded([...next]);
    };

    const toggleFolder = async (dir: string) => {
        if (expanded.has(dir)) {
            setExpanded(dir, false);
            return;
        }
        try {
            await load(dir);
            setExpanded(dir, true);
        } catch (e) {
            setError(String(e));
        }
    };

    /** Where a new item goes: the selected folder, or the selected file's folder. */
    const targetDir = () => {
        if (!root || !selected) return root;
        const isDir = Object.values(children).some((list) => list.some((e) => e.path === selected && e.is_dir));
        return isDir ? selected : parentOf(selected);
    };

    const startCreate = async (kind: Kind, dir: string | null = targetDir()) => {
        if (!dir) return;
        setError(null);
        setMenu(null);
        if (dir !== root && !expanded.has(dir)) {
            try {
                await load(dir);
                setExpanded(dir, true);
            } catch (e) {
                setError(String(e));
                return;
            }
        }
        setCreating({ dir, kind });
    };

    const finishCreate = async (name: string) => {
        const job = creating;
        if (!job) return;
        let finalName = name.trim();
        if (!finalName) {
            setCreating(null);
            return;
        }
        // A file named without an extension becomes a Markdown note.
        if (job.kind === 'file' && !finalName.includes('.')) finalName += '.md';
        try {
            const path = await invoke<string>(job.kind === 'file' ? 'create_file' : 'create_folder', {
                dir: job.dir,
                name: finalName,
            });
            setCreating(null);
            setError(null);
            await load(job.dir);
            setSelected(path);
            if (job.kind === 'file') await openPath(path);
        } catch (e) {
            setError(String(e));
        }
    };

    /** Runs a menu action, closing the menu and showing any error in the sidebar. */
    const act = (fn: () => Promise<unknown> | void) => {
        setMenu(null);
        setError(null);
        Promise.resolve()
            .then(fn)
            .catch((e) => setError(String(e)));
    };

    const finishRename = async (entry: Entry, name: string) => {
        setRenaming(null);
        const next = name.trim();
        if (!next || next === entry.name) return;
        try {
            const to = await invoke<string>('rename_path', { path: entry.path, newName: next });
            useEditorStore.getState().pathMoved(entry.path, to);
            // Open folders inside it stay open under the new name.
            const { explorerExpanded, setExplorerExpanded } = useSettingsStore.getState();
            setExplorerExpanded(
                explorerExpanded.map((d) => (d === entry.path || d.startsWith(entry.path + '/') ? to + d.slice(entry.path.length) : d)),
            );
            setSelected(to);
            await refresh();
        } catch (e) {
            setError(String(e));
        }
    };

    const moveToTrash = async (entry: Entry) => {
        const what = entry.is_dir ? `the folder “${entry.name}” and everything in it` : `“${entry.name}”`;
        const ok = await ask(`Move ${what} to the Trash?`, {
            title: 'Move to Trash',
            kind: 'warning',
            okLabel: 'Move to Trash',
            cancelLabel: 'Cancel',
        });
        if (!ok) return;
        await invoke('trash_path', { path: entry.path });
        useEditorStore.getState().pathRemoved(entry.path);
        if (selected === entry.path) setSelected(null);
        await refresh();
    };

    const copyPath = async (path: string) => {
        try {
            await navigator.clipboard.writeText(path);
        } catch {
            const field = document.createElement('textarea');
            field.value = path;
            field.style.cssText = 'position:fixed;top:-1000px;opacity:0';
            document.body.appendChild(field);
            field.select();
            document.execCommand('copy');
            field.remove();
        }
    };

    // Drag the right edge to resize.
    const dragRef = useRef<{ x: number; w: number } | null>(null);
    const onResizeStart = (e: React.MouseEvent) => {
        e.preventDefault();
        dragRef.current = { x: e.clientX, w: width };
        const move = (ev: MouseEvent) => {
            if (dragRef.current) {
                useSettingsStore.getState().setExplorerWidth(dragRef.current.w + ev.clientX - dragRef.current.x);
            }
        };
        const up = () => {
            dragRef.current = null;
            document.body.classList.remove('explorer-resizing');
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
        };
        document.body.classList.add('explorer-resizing');
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
    };

    if (!show) return null;

    const renderCreateRow = (depth: number) =>
        creating && (
            <CreateRow
                key="__create"
                kind={creating.kind}
                depth={depth}
                onDone={(name) => void finishCreate(name)}
                onCancel={() => {
                    setCreating(null);
                    setError(null);
                }}
            />
        );

    const renderDir = (dir: string, depth: number): React.ReactNode => {
        const entries = children[dir] ?? [];
        return (
            <>
                {creating?.dir === dir && renderCreateRow(depth)}
                {entries.map((entry) => {
                    const isOpen = entry.is_dir && expanded.has(entry.path);
                    const cls = [
                        'explorer-row',
                        entry.path === selected ? 'selected' : '',
                        entry.path === activePath ? 'active' : '',
                    ].join(' ');
                    if (renaming === entry.path) {
                        return (
                            <React.Fragment key={entry.path}>
                                <NameRow
                                    kind={entry.is_dir ? 'folder' : 'file'}
                                    depth={depth}
                                    initial={entry.name}
                                    onDone={(name) => void finishRename(entry, name)}
                                    onCancel={() => setRenaming(null)}
                                />
                                {isOpen && renderDir(entry.path, depth + 1)}
                            </React.Fragment>
                        );
                    }
                    return (
                        <React.Fragment key={entry.path}>
                            <div
                                className={cls}
                                style={{ paddingLeft: 8 + depth * 14 }}
                                title={entry.path}
                                onClick={() => {
                                    setSelected(entry.path);
                                    if (entry.is_dir) void toggleFolder(entry.path);
                                    else void openPath(entry.path);
                                }}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    setSelected(entry.path);
                                    setMenu({ x: e.clientX, y: e.clientY, dir: entry.is_dir ? entry.path : parentOf(entry.path), entry });
                                }}
                            >
                                <span className={`explorer-chevron ${isOpen ? 'open' : ''}`}>
                                    {entry.is_dir && <IconChevron />}
                                </span>
                                <span className={`explorer-icon ${entry.is_dir ? 'dir' : ''}`}>
                                    {entry.is_dir ? <IconFolder /> : <IconFile />}
                                </span>
                                <span className="explorer-name">{entry.name}</span>
                            </div>
                            {isOpen && renderDir(entry.path, depth + 1)}
                        </React.Fragment>
                    );
                })}
            </>
        );
    };

    return (
        <aside className="explorer" style={{ width }}>
            {root ? (
                <>
                    <div className="explorer-header">
                        <span className="explorer-title" title={root}>
                            {baseName(root)}
                        </span>
                        <button className="explorer-tool" title="New file" aria-label="New file" onClick={() => void startCreate('file')}>
                            <IconNewFile />
                        </button>
                        <button className="explorer-tool" title="New folder" aria-label="New folder" onClick={() => void startCreate('folder')}>
                            <IconNewFolder />
                        </button>
                        <button className="explorer-tool" title="Refresh" aria-label="Refresh" onClick={() => void refresh()}>
                            <IconRefresh />
                        </button>
                        <button className="explorer-tool" title="Open another folder (⇧⌘O)" aria-label="Open folder" onClick={() => void handleOpenFolder()}>
                            <IconFolderOpen />
                        </button>
                    </div>
                    {error && (
                        <div className="explorer-error" onClick={() => setError(null)}>
                            {error}
                        </div>
                    )}
                    <div
                        className="explorer-tree"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setSelected(null);
                        }}
                        onContextMenu={(e) => {
                            if (e.target !== e.currentTarget) return;
                            e.preventDefault();
                            setSelected(null);
                            setMenu({ x: e.clientX, y: e.clientY, dir: root, entry: null });
                        }}
                    >
                        {rootError ? (
                            <div className="explorer-empty">
                                <p>This folder can't be read.</p>
                                <button className="explorer-button" onClick={() => void handleOpenFolder()}>
                                    Open Folder…
                                </button>
                            </div>
                        ) : (
                            <>
                                {renderDir(root, 0)}
                                {children[root]?.length === 0 && !creating && <div className="explorer-hint">Empty folder</div>}
                            </>
                        )}
                    </div>
                </>
            ) : (
                <div className="explorer-empty">
                    <p>Pick a folder to browse its files here.</p>
                    <button className="explorer-button" onClick={() => void handleOpenFolder()}>
                        Open Folder…
                    </button>
                </div>
            )}
            <div className="explorer-resize" onMouseDown={onResizeStart} />
            {/* In a portal: the sidebar's backdrop blur would otherwise make
                this fixed menu position itself against the sidebar. */}
            {menu &&
                createPortal(
                    <ContextMenu
                        x={menu.x}
                        y={menu.y}
                        items={[
                            ...(menu.entry && !menu.entry.is_dir
                                ? [{ label: 'Open in New Tab', run: () => act(() => openPath(menu.entry!.path)) }, SEP]
                                : []),
                            { label: 'New File', run: () => void startCreate('file', menu.dir) },
                            { label: 'New Folder', run: () => void startCreate('folder', menu.dir) },
                            ...(menu.entry
                                ? [
                                      SEP,
                                      { label: 'Rename…', run: () => act(() => setRenaming(menu.entry!.path)) },
                                      { label: 'Move to Trash', danger: true, run: () => act(() => moveToTrash(menu.entry!)) },
                                  ]
                                : []),
                            SEP,
                            { label: 'Copy Path', run: () => act(() => copyPath(menu.entry?.path ?? menu.dir)) },
                            {
                                label: 'Reveal in Finder',
                                run: () => act(() => invoke('reveal_path', { path: menu.entry?.path ?? menu.dir })),
                            },
                            {
                                label: `Open in ${terminalName}`,
                                run: () => act(() => invoke('open_terminal', { path: menu.entry?.path ?? menu.dir, app: terminalApp })),
                            },
                        ]}
                    />,
                    document.querySelector('.app') ?? document.body
                )}
        </aside>
    );
};

type MenuItem = { label: string; run: () => void; danger?: boolean } | typeof SEP;
const SEP = { separator: true } as const;

/** The explorer's right-click menu, kept on screen. */
const ContextMenu: React.FC<{ x: number; y: number; items: MenuItem[] }> = ({ x, y, items }) => {
    const ref = useRef<HTMLDivElement>(null);
    const [pos, setPos] = useState({ left: x, top: y });
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const { width, height } = el.getBoundingClientRect();
        setPos({
            left: Math.max(4, Math.min(x, window.innerWidth - width - 4)),
            top: Math.max(4, Math.min(y, window.innerHeight - height - 4)),
        });
    }, [x, y]);
    return (
        <div className="explorer-menu" ref={ref} role="menu" style={pos} onMouseDown={(e) => e.stopPropagation()}>
            {items.map((item, i) =>
                'separator' in item ? (
                    <div key={i} className="explorer-menu-sep" role="separator" />
                ) : (
                    <button key={i} role="menuitem" className={item.danger ? 'danger' : ''} onClick={item.run}>
                        {item.label}
                    </button>
                ),
            )}
        </div>
    );
};

/** The inline name field for a new file or folder. */
const CreateRow: React.FC<{ kind: Kind; depth: number; onDone: (name: string) => void; onCancel: () => void }> = (props) => (
    <NameRow {...props} initial="" />
);

/** An inline name field: a new item's, or a rename (the name before its extension selected). */
const NameRow: React.FC<{
    kind: Kind;
    depth: number;
    initial: string;
    onDone: (name: string) => void;
    onCancel: () => void;
}> = ({ kind, depth, initial, onDone, onCancel }) => {
    const [name, setName] = useState(initial);
    const done = useRef(false);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => {
        const el = input.current;
        if (!el || !initial) return;
        const dot = kind === 'file' ? initial.lastIndexOf('.') : -1;
        el.setSelectionRange(0, dot > 0 ? dot : initial.length);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return (
        <div className="explorer-row creating" style={{ paddingLeft: 8 + depth * 14 }}>
            <span className="explorer-chevron" />
            <span className={`explorer-icon ${kind === 'folder' ? 'dir' : ''}`}>
                {kind === 'folder' ? <IconFolder /> : <IconFile />}
            </span>
            <input
                ref={input}
                className="explorer-input"
                autoFocus
                spellCheck={false}
                placeholder={kind === 'folder' ? 'Folder name' : 'Untitled.md'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        done.current = true;
                        onDone(name);
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        done.current = true;
                        onCancel();
                    }
                }}
                onBlur={() => {
                    if (done.current) return;
                    if (name.trim()) onDone(name);
                    else onCancel();
                }}
            />
        </div>
    );
};
