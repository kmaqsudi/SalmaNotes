import React, { useRef, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSettingsStore } from '../stores/settingsStore';
import { useDefaultTerminal } from '../hooks/useDefaultTerminal';
import { useUpdateStore } from '../stores/updateStore';
import { useSystemFonts, BUILTIN_FONTS } from '../hooks/useSystemFonts';
import { FontPicker, type FontOption } from './FontPicker';
import { APP_ICONS, useLogoUrl } from '../hooks/useAppIcon';
import './Settings.css';

// Icons
const IconAppIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="5" /><circle cx="12" cy="10" r="3" /><path d="M7 21v-1a5 5 0 0 1 10 0v1" /></svg>
);
const IconBrush = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r="0.5" /><circle cx="17.5" cy="10.5" r="0.5" /><circle cx="8.5" cy="7.5" r="0.5" /><circle cx="6.5" cy="12.5" r="0.5" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.555C21.965 6.012 17.461 2 12 2z" /></svg>
);

const IconType = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
);

const IconWrap = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M3 12h15a3 3 0 1 1 0 6h-4" /><polyline points="16 16 14 18 16 20" /><path d="M3 18h7" /></svg>
);

const IconSaveClock = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M12 11v3l2 1" /><circle cx="12" cy="14" r="4" /></svg>
);

const IconUpdate = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></svg>
);
const IconTerminal = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m6 9 3 3-3 3" /><path d="M12 15h5" /></svg>
);
const IconClock = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></svg>
);


const IconGithub = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" /></svg>
);

export const Settings: React.FC = () => {
    const {
        isSettingsOpen, toggleSettings,
        theme, setTheme,
        fontFamily, setFontFamily, fontSize, setFontSize,
        wordWrap, toggleWordWrap,
        autoSave, toggleAutoSave, autoSaveDelay, setAutoSaveDelay,
        appIcon, setAppIcon,
        autoCheckUpdates, toggleAutoCheckUpdates,
        terminalApp, setTerminalApp,
    } = useSettingsStore();
    // Terminal apps installed on this Mac, for File Explorer → Open in Terminal.
    const [terminals, setTerminals] = useState<{ id: string; name: string }[]>([{ id: 'Terminal', name: 'Terminal' }]);
    const defaultTerminal = useDefaultTerminal(isSettingsOpen);
    useEffect(() => {
        if (!isSettingsOpen) return;
        invoke<{ id: string; name: string }[]>('installed_terminals')
            .then((list) => list.length > 0 && setTerminals(list))
            .catch(() => {});
    }, [isSettingsOpen]);
    const checkForUpdates = useUpdateStore((u) => u.check);
    const updateStatus = useUpdateStore((u) => u.status);
    const updateVersion = useUpdateStore((u) => u.version);
    const updateNote =
        updateStatus === 'checking' ? 'Checking…'
        : updateStatus === 'uptodate' ? 'Up to date'
        : updateStatus === 'available' ? `${updateVersion} available`
        : updateStatus === 'downloading' || updateStatus === 'installing' ? 'Updating…'
        : updateStatus === 'error' ? 'Check failed'
        : '';
    const logoUrl = useLogoUrl();

    const systemFonts = useSystemFonts();
    // Kept as text while typing: committing every keystroke would clamp "1" to
    // the minimum before you finish typing "16".
    const [sizeDraft, setSizeDraft] = useState(String(fontSize));
    useEffect(() => setSizeDraft(String(fontSize)), [fontSize]);
    const fontOptions: FontOption[] = [
        ...BUILTIN_FONTS.map((f) => ({ ...f, group: 'Default' })),
        // Quoted: family names contain spaces.
        ...systemFonts.map((family) => ({
            label: family,
            value: `"${family}"`,
            group: 'Installed',
        })),
    ];
    const overlayRef = useRef<HTMLDivElement>(null);

    const handleOverlayClick = (e: React.MouseEvent) => {
        if (e.target === overlayRef.current) {
            toggleSettings();
        }
    };

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isSettingsOpen) toggleSettings();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isSettingsOpen, toggleSettings]);

    if (!isSettingsOpen) return null;

    return (
        <div className="settings-overlay" ref={overlayRef} onClick={handleOverlayClick}>
            <div className="settings-modal">
                <div className="settings-header">
                    <span className="settings-title">Settings</span>
                    <button className="settings-close" onClick={toggleSettings}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                </div>

                <div className="settings-content">
                    <div className="settings-group">
                        <span className="settings-group-title">Appearance</span>
                        <div className="settings-section">
                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconBrush /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">App theme</span>
                                        <span className="settings-desc">Select which app theme to display</span>
                                    </div>
                                </div>
                                <select
                                    className="settings-select"
                                    value={theme}
                                    onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')}
                                >
                                    <option value="light">Light</option>
                                    <option value="dark">Dark</option>
                                    <option value="system">Use system setting</option>
                                </select>
                            </div>

                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconAppIcon /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">App icon</span>
                                        <span className="settings-desc">Shown in the Dock while the app is open</span>
                                    </div>
                                </div>
                                <div className="settings-icon-choices" role="radiogroup" aria-label="App icon">
                                    {(Object.keys(APP_ICONS) as (keyof typeof APP_ICONS)[]).map((key) => (
                                        <button
                                            key={key}
                                            role="radio"
                                            aria-checked={appIcon === key}
                                            className={`settings-icon-choice ${appIcon === key ? 'selected' : ''}`}
                                            onClick={() => setAppIcon(key)}
                                            title={APP_ICONS[key].label}
                                        >
                                            <img src={APP_ICONS[key].url} alt="" />
                                            <span>{APP_ICONS[key].label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconType /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Font</span>
                                        <span className="settings-desc">Family and size</span>
                                    </div>
                                </div>
                                <div className="settings-controls">
                                    <FontPicker
                                        value={fontFamily}
                                        options={fontOptions}
                                        onChange={setFontFamily}
                                    />
                                    <span className="settings-number">
                                        <input
                                            type="number"
                                            min={8}
                                            max={300}
                                            step={1}
                                            value={sizeDraft}
                                            aria-label="Font size in pixels"
                                            onChange={(e) => {
                                                setSizeDraft(e.target.value);
                                                // Commit straight away for values already in
                                                // range, so steppers and arrow keys feel live.
                                                const parsed = Number(e.target.value);
                                                if (Number.isInteger(parsed) && parsed >= 8 && parsed <= 300) {
                                                    setFontSize(parsed);
                                                }
                                            }}
                                            onBlur={() => {
                                                const parsed = Number(sizeDraft);
                                                if (Number.isFinite(parsed) && sizeDraft.trim() !== '') {
                                                    // setFontSize clamps to 8-300.
                                                    setFontSize(Math.round(parsed));
                                                } else {
                                                    setSizeDraft(String(fontSize));
                                                }
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') e.currentTarget.blur();
                                                if (e.key === 'Escape') {
                                                    setSizeDraft(String(fontSize));
                                                    e.currentTarget.blur();
                                                }
                                            }}
                                        />
                                        <span className="settings-number-unit">px</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="settings-group">
                        <span className="settings-group-title">Editor</span>
                        <div className="settings-section">
                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconWrap /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Word wrap</span>
                                        <span className="settings-desc">Wrap long lines of text</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={wordWrap}
                                    aria-label="Word wrap"
                                    className={`settings-toggle ${wordWrap ? 'active' : ''}`}
                                    onClick={toggleWordWrap}
                                >
                                    <span className="settings-toggle-handle" />
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="settings-group">
                        <span className="settings-group-title">Files</span>
                        <div className="settings-section">
                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconSaveClock /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Auto-save</span>
                                        <span className="settings-desc">
                                            Save tabs that already have a file, as you type
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={autoSave}
                                    aria-label="Auto-save"
                                    className={`settings-toggle ${autoSave ? 'active' : ''}`}
                                    onClick={toggleAutoSave}
                                >
                                    <span className="settings-toggle-handle" />
                                </button>
                            </div>
                            <div className={`settings-row ${autoSave ? '' : 'is-disabled'}`}>
                                <div className="settings-info">
                                    <div className="settings-icon"><IconClock /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Save after</span>
                                        <span className="settings-desc">How long to wait once you stop typing</span>
                                    </div>
                                </div>
                                <select
                                    className="settings-select settings-select-small"
                                    value={autoSaveDelay}
                                    onChange={(e) => setAutoSaveDelay(parseInt(e.target.value))}
                                >
                                    <option value={400}>0.4s</option>
                                    <option value={800}>0.8s</option>
                                    <option value={1500}>1.5s</option>
                                    <option value={3000}>3s</option>
                                    <option value={5000}>5s</option>
                                </select>
                            </div>
                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconTerminal /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Terminal app</span>
                                        <span className="settings-desc">
                                            Used by Open in Terminal. Automatic follows your default terminal.
                                        </span>
                                    </div>
                                </div>
                                <select
                                    className="settings-select settings-select-small"
                                    aria-label="Terminal app"
                                    value={terminalApp}
                                    onChange={(e) => setTerminalApp(e.target.value)}
                                >
                                    <option value="auto">Automatic ({defaultTerminal})</option>
                                    {terminals.map((t) => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                    {terminalApp !== 'auto' && !terminals.some((t) => t.id === terminalApp) && (
                                        <option value={terminalApp}>{terminalApp}</option>
                                    )}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div className="settings-group">
                        <span className="settings-group-title">Updates</span>
                        <div className="settings-section">
                            <div className="settings-row">
                                <div className="settings-info">
                                    <div className="settings-icon"><IconUpdate /></div>
                                    <div className="settings-label-group">
                                        <span className="settings-label">Check automatically</span>
                                        <span className="settings-desc">Look for a new version on launch and every few hours</span>
                                    </div>
                                </div>
                                <div className="settings-controls">
                                    {updateNote && <span className="settings-update-note">{updateNote}</span>}
                                    <button
                                        type="button"
                                        className="settings-check-now"
                                        disabled={updateStatus === 'checking' || updateStatus === 'downloading'}
                                        onClick={() => void checkForUpdates(true)}
                                    >
                                        Check Now
                                    </button>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={autoCheckUpdates}
                                        aria-label="Check for updates automatically"
                                        className={`settings-toggle ${autoCheckUpdates ? 'active' : ''}`}
                                        onClick={toggleAutoCheckUpdates}
                                    >
                                        <span className="settings-toggle-handle" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* About / Credits */}
                <div className="settings-footer">
                    <div className="settings-about">
                        <img src={logoUrl} alt="SalmaNotes" className="settings-app-icon" />
                        <div className="settings-app-info">
                            <span className="settings-app-name">SalmaNotes</span>
                            <a
                                href={`https://github.com/kmaqsudi/SalmaNotes/releases/tag/app-v${__APP_VERSION__}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="settings-app-version"
                                title="Release notes for this version"
                            >
                                Version {__APP_VERSION__}
                            </a>
                        </div>
                    </div>
                    <a
                        href="https://github.com/kmaqsudi/SalmaNotes"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="settings-credit"
                    >
                        <IconGithub />
                        <span> </span>
                    </a>
                </div>
            </div>
        </div>
    );
};
