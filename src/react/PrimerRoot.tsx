import { BaseStyles, ThemeProvider } from '@primer/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { getMode, isHighContrast, type Mode } from '../scripts/theme';

interface Props {
    children: React.ReactNode;
}

/**
 * 全站共用的 Primer ThemeProvider + BaseStyles 包装器：
 * - 实时监听 theme-mode-change、prefers-contrast、astro:after-swap 与 html[data-color-mode] 变化；
 * - 使用 flushSync 确保在 View Transition 截帧前同步提交新主题，避免任何延迟或闪烁。
 */
export default function PrimerRoot({ children }: Props) {
    const [mode, setMode] = useState<Mode>('light');
    const [highContrast, setHighContrast] = useState(false);

    useEffect(() => {
        setMode(getMode());
        setHighContrast(isHighContrast());

        const syncNow = (next: Mode) => {
            try {
                flushSync(() => setMode(next));
            } catch {
                setMode(next);
            }
        };

        const onThemeChange = (ev: Event) => {
            const detail = (ev as CustomEvent<{ mode?: Mode }>).detail;
            syncNow(detail?.mode ?? getMode());
        };
        const onAfterSwap = () => {
            syncNow(getMode());
            setHighContrast(isHighContrast());
        };

        const mo = new MutationObserver(() => {
            syncNow(getMode());
        });
        mo.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-color-mode'],
        });

        const contrastMql = window.matchMedia('(prefers-contrast: more)');
        const onContrastChange = (ev: MediaQueryListEvent) => setHighContrast(ev.matches);
        contrastMql.addEventListener('change', onContrastChange);

        window.addEventListener('theme-mode-change', onThemeChange);
        document.addEventListener('astro:after-swap', onAfterSwap);
        return () => {
            mo.disconnect();
            contrastMql.removeEventListener('change', onContrastChange);
            window.removeEventListener('theme-mode-change', onThemeChange);
            document.removeEventListener('astro:after-swap', onAfterSwap);
        };
    }, []);

    return (
        <ThemeProvider
            colorMode={mode}
            dayScheme={highContrast ? 'light_high_contrast' : 'light'}
            nightScheme={highContrast ? 'dark_high_contrast' : 'dark_dimmed'}
        >
            <BaseStyles>{children}</BaseStyles>
        </ThemeProvider>
    );
}
