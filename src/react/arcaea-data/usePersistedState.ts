import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * SSR 安全的 localStorage 状态持久化 hook：
 * - 首帧使用默认值渲染，避免 Astro SSR / 水合不匹配；
 * - 挂载后从 localStorage 恢复（支持与默认对象浅合并兜底）；
 * - 后续变更自动写回 localStorage；调用 reset() 时清空缓存并恢复默认。
 */
export function usePersistedState<T>(
    storageKey: string,
    createDefault: () => T,
    normalize?: (raw: unknown, fallback: T) => T,
): [T, React.Dispatch<React.SetStateAction<T>>, () => void] {
    const [state, setState] = useState<T>(createDefault);
    const hydratedRef = useRef(false);

    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (raw) {
                const parsed: unknown = JSON.parse(raw);
                const def = createDefault();
                if (normalize) {
                    setState(normalize(parsed, def));
                } else if (
                    parsed &&
                    typeof parsed === 'object' &&
                    !Array.isArray(parsed) &&
                    def &&
                    typeof def === 'object' &&
                    !Array.isArray(def)
                ) {
                    setState({ ...def, ...(parsed as Partial<T>) });
                } else {
                    setState(parsed as T);
                }
            }
        } catch {
            /* ignore corrupt cache or storage restrictions */
        } finally {
            hydratedRef.current = true;
        }
    }, [storageKey]);

    useEffect(() => {
        if (!hydratedRef.current) return;
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(state));
        } catch {
            /* ignore quota or private mode errors */
        }
    }, [storageKey, state]);

    const reset = useCallback(() => {
        try {
            window.localStorage.removeItem(storageKey);
        } catch {
            /* ignore */
        }
        setState(createDefault());
    }, [storageKey]);

    return [state, setState, reset];
}
