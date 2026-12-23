import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

/** Names from Settings → Terminal app ids, for the menu. */
export const TERMINAL_NAMES: Record<string, string> = { iTerm: 'iTerm2' };

/**
 * The name of the Mac's default terminal (what "Automatic" opens). Looked up
 * while `active`, and again whenever the window comes back to the front, so
 * making another terminal the default shows up without restarting.
 */
export function useDefaultTerminal(active: boolean): string {
    const [name, setName] = useState('Terminal');
    useEffect(() => {
        if (!active) return;
        const look = () =>
            void invoke<string>('default_terminal')
                .then((n) => n && setName(n))
                .catch(() => {});
        look();
        window.addEventListener('focus', look);
        return () => window.removeEventListener('focus', look);
    }, [active]);
    return name;
}
