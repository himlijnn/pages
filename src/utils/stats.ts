const DEVICE_ID_KEY = 'site_device_id';
const VIEWED_HOUR_PREFIX = 'site_viewed_hour:';

function getCurrentHourUtc8(): string {
    const ms = Date.now() + 8 * 60 * 60 * 1000;
    return new Date(ms).toISOString().slice(0, 13);
}

function getDeviceId(): string {
    try {
        const existing = localStorage.getItem(DEVICE_ID_KEY);
        if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
            return existing;
        }
        const generated =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        localStorage.setItem(DEVICE_ID_KEY, generated);
        return generated;
    } catch {
        return '';
    }
}

export function formatCompactCount(count: number): string {
    return count > 999 ? '999+' : String(count);
}

export function emitStatUpdate(key: string, count: number): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('stats-update', { detail: { key, count } }));
}

export async function fetchStats(keys?: string[]): Promise<Record<string, number> | null> {
    try {
        const qs = keys && keys.length > 0 ? `?keys=${encodeURIComponent(keys.join(','))}` : '';
        const res = await fetch(`/api/stats${qs}`, { cache: 'no-store' });
        if (!res.ok) return null;
        const data = (await res.json()) as { counts?: Record<string, number> };
        return data.counts ?? null;
    } catch {
        return null;
    }
}

export async function recordBlogView(slug: string): Promise<number | null> {
    const key = `blog:${slug}`;
    const currentHour = getCurrentHourUtc8();

    let alreadyThisHour = false;
    try {
        alreadyThisHour = localStorage.getItem(`${VIEWED_HOUR_PREFIX}${slug}`) === currentHour;
    } catch {
        /* ignore */
    }

    if (alreadyThisHour) {
        const counts = await fetchStats([key]);
        const count = counts?.[key];
        if (typeof count === 'number') {
            emitStatUpdate(key, count);
            return count;
        }
        return null;
    }

    try {
        const res = await fetch('/api/stats/view', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug, deviceId: getDeviceId() }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { count?: number };
        if (typeof data.count === 'number') {
            try {
                localStorage.setItem(`${VIEWED_HOUR_PREFIX}${slug}`, currentHour);
            } catch {
                /* ignore */
            }
            emitStatUpdate(key, data.count);
            return data.count;
        }
        return null;
    } catch {
        return null;
    }
}

export async function recordToolCopy(id: string): Promise<number | null> {
    const key = `tool:${id}`;
    try {
        const res = await fetch('/api/stats/tool', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
            keepalive: true,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { count?: number };
        if (typeof data.count === 'number') {
            emitStatUpdate(key, data.count);
            return data.count;
        }
        return null;
    } catch {
        return null;
    }
}
