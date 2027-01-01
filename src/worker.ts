import blogListData from './assets/blogs/bloglist.json';
import toolListData from './assets/tools/toollist.json';

interface D1Result<T = unknown> {
    results?: T[];
    meta?: {
        changes?: number;
    };
}

interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    first<T = Record<string, unknown>>(): Promise<T | null>;
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
    run(): Promise<D1Result>;
}

interface D1Database {
    prepare(query: string): D1PreparedStatement;
}

interface Fetcher {
    fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface Env {
    ASSETS: Fetcher;
    DB?: D1Database;
}

const VALID_BLOG_SLUGS = new Set(
    (blogListData.blogs ?? [])
        .map((b) => b.id)
        .filter((id) => typeof id === 'string' && id !== 'about'),
);

const VALID_TOOL_IDS = new Set(
    (toolListData.tools ?? [])
        .map((t) => t.id)
        .filter((id) => typeof id === 'string' && id.length > 0),
);

const BOT_UA_RE =
    /bot|crawler|spider|slurp|bingpreview|lighthouse|headlesschrome|prerender|facebookexternalhit|whatsapp|telegrambot/i;

function json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
        },
    });
}

/** 返回 UTC+8 当前小时 YYYY-MM-DDTHH */
function getCurrentHourUtc8(): string {
    const ms = Date.now() + 8 * 60 * 60 * 1000;
    return new Date(ms).toISOString().slice(0, 13);
}

async function sha256Hex(input: string): Promise<string> {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return [...new Uint8Array(buf)]
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

async function getDeviceHash(request: Request, deviceId?: string): Promise<string> {
    const cleanId =
        typeof deviceId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(deviceId)
            ? deviceId
            : '';
    if (cleanId) {
        return sha256Hex(`dev:${cleanId}`);
    }
    const ip =
        request.headers.get('CF-Connecting-IP') ??
        request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
        'unknown';
    const ua = request.headers.get('User-Agent') ?? '';
    return sha256Hex(`fp:${ip}|${ua}`);
}

function isValidStatKey(key: string): boolean {
    if (key.startsWith('blog:')) return VALID_BLOG_SLUGS.has(key.slice(5));
    if (key.startsWith('tool:')) return VALID_TOOL_IDS.has(key.slice(5));
    return false;
}

async function handleGetStats(request: Request, db: D1Database): Promise<Response> {
    const url = new URL(request.url);
    const rawKeys = url.searchParams.get('keys');

    if (rawKeys) {
        const keys = [...new Set(rawKeys.split(',').map((k) => k.trim()).filter(isValidStatKey))].slice(
            0,
            100,
        );
        if (keys.length === 0) return json({ counts: {} });

        const placeholders = keys.map(() => '?').join(', ');
        const res = await db
            .prepare(`SELECT key, count FROM stats_counters WHERE key IN (${placeholders})`)
            .bind(...keys)
            .all<{ key: string; count: number }>();

        const counts: Record<string, number> = {};
        for (const k of keys) counts[k] = 0;
        for (const row of res.results ?? []) {
            counts[row.key] = row.count;
        }
        return json({ counts });
    }

    const res = await db
        .prepare('SELECT key, count FROM stats_counters')
        .all<{ key: string; count: number }>();

    const counts: Record<string, number> = {};
    for (const slug of VALID_BLOG_SLUGS) counts[`blog:${slug}`] = 0;
    for (const id of VALID_TOOL_IDS) counts[`tool:${id}`] = 0;
    for (const row of res.results ?? []) {
        if (isValidStatKey(row.key)) {
            counts[row.key] = row.count;
        }
    }
    return json({ counts });
}

async function handleBlogView(request: Request, db: D1Database): Promise<Response> {
    let body: { slug?: string; deviceId?: string };
    try {
        body = (await request.json()) as { slug?: string; deviceId?: string };
    } catch {
        return json({ error: 'Invalid JSON' }, 400);
    }

    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (!VALID_BLOG_SLUGS.has(slug)) {
        return json({ error: 'Unknown blog slug' }, 400);
    }

    const key = `blog:${slug}`;
    const ua = request.headers.get('User-Agent') ?? '';
    let counted = false;

    if (!BOT_UA_RE.test(ua)) {
        const deviceHash = await getDeviceHash(request, body.deviceId);
        const currentHour = getCurrentHourUtc8();

        const dedup = await db
            .prepare(
                'INSERT OR IGNORE INTO blog_view_dedup (slug, device_hash, view_date) VALUES (?, ?, ?)',
            )
            .bind(slug, deviceHash, currentHour)
            .run();

        if ((dedup.meta?.changes ?? 0) > 0) {
            counted = true;
            await db
                .prepare(
                    `INSERT INTO stats_counters (key, count, updated_at)
                     VALUES (?, 1, datetime('now'))
                     ON CONFLICT(key) DO UPDATE SET count = count + 1, updated_at = datetime('now')`,
                )
                .bind(key)
                .run();
        }
    }

    const row = await db
        .prepare('SELECT count FROM stats_counters WHERE key = ?')
        .bind(key)
        .first<{ count: number }>();

    return json({ key, count: row?.count ?? 0, counted });
}

async function handleToolCopy(request: Request, db: D1Database): Promise<Response> {
    let body: { id?: string };
    try {
        body = (await request.json()) as { id?: string };
    } catch {
        return json({ error: 'Invalid JSON' }, 400);
    }

    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!VALID_TOOL_IDS.has(id)) {
        return json({ error: 'Unknown tool id' }, 400);
    }

    const key = `tool:${id}`;
    const row = await db
        .prepare(
            `INSERT INTO stats_counters (key, count, updated_at)
             VALUES (?, 1, datetime('now'))
             ON CONFLICT(key) DO UPDATE SET count = count + 1, updated_at = datetime('now')
             RETURNING count`,
        )
        .bind(key)
        .first<{ count: number }>();

    return json({ key, count: row?.count ?? 1 });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname.startsWith('/api/')) {
            if (!env.DB) {
                return json({ error: 'Database not configured' }, 503);
            }

            try {
                if (url.pathname === '/api/stats' && request.method === 'GET') {
                    return await handleGetStats(request, env.DB);
                }
                if (url.pathname === '/api/stats/view' && request.method === 'POST') {
                    return await handleBlogView(request, env.DB);
                }
                if (url.pathname === '/api/stats/tool' && request.method === 'POST') {
                    return await handleToolCopy(request, env.DB);
                }
                return json({ error: 'Not found' }, 404);
            } catch (err) {
                console.error('[api/stats] error:', err);
                return json({ error: 'Internal error' }, 500);
            }
        }

        return env.ASSETS.fetch(request);
    },
};
