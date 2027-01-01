import { Button, CounterLabel, Label, SegmentedControl, TextInput } from '@primer/react';
import {
    CheckIcon,
    ChevronRightIcon,
    CodeSquareIcon,
    CopyIcon,
    PulseIcon,
    SearchIcon,
    UploadIcon,
    XIcon,
    ZapIcon,
} from '@primer/octicons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { copyText } from '../utils/clipboard';
import { md5, md5Bytes } from '../utils/md5';
import { fetchStats, formatCompactCount, recordToolCopy } from '../utils/stats';
import { getTagTone } from '../utils/tagTone';
import PrimerRoot from './PrimerRoot';

export interface ToolItem {
    id: string;
    idx?: number;
    has_page: boolean;
    title: string;
    description?: string;
    href?: string;
    placeholder?: string;
    tags?: string[];
    badge?: string;
}

interface Props {
    tools: ToolItem[];
}

const MAX_INPUT_LEN = 65535;

function InstantMd5Box({ placeholder }: { placeholder?: string }) {
    const [val, setVal] = useState('');
    const [fileDigest, setFileDigest] = useState<{ name: string; hash: string } | null>(null);
    const [upper, setUpper] = useState(false);
    const [copied, setCopied] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const digest = useMemo(() => {
        const raw = fileDigest ? fileDigest.hash : md5(val);
        return upper ? raw.toUpperCase() : raw;
    }, [val, fileDigest, upper]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const buf = await file.arrayBuffer();
        const hash = md5Bytes(new Uint8Array(buf));
        setFileDigest({ name: file.name, hash });
        setVal('');
        e.target.value = '';
    };

    const copyDigest = async () => {
        if (!digest) return;
        if (await copyText(digest)) {
            setCopied(true);
            void recordToolCopy('md5');
            window.setTimeout(() => setCopied(false), 1500);
        }
    };

    const handleClear = () => {
        setVal('');
        setFileDigest(null);
    };

    const hasInput = Boolean(val || fileDigest);

    return (
        <div className="tool-instant">
            <div className="tool-instant__row">
                <TextInput
                    block
                    monospace
                    value={val}
                    maxLength={MAX_INPUT_LEN}
                    onChange={(e) => {
                        setFileDigest(null);
                        setVal(e.target.value);
                    }}
                    placeholder={
                        fileDigest
                            ? `[文件] ${fileDigest.name}`
                            : (placeholder ?? '输入内容或上传文件')
                    }
                    aria-label="MD5 输入文本"
                    spellCheck={false}
                    trailingAction={
                        hasInput ? (
                            <TextInput.Action
                                type="button"
                                onClick={handleClear}
                                icon={XIcon}
                                aria-label="清空"
                                tooltipDirection="nw"
                            />
                        ) : undefined
                    }
                />
                <input
                    ref={fileInputRef}
                    type="file"
                    className="tool-instant__file-hidden"
                    onChange={handleFileChange}
                    aria-label="选择文件计算 MD5"
                />
                <Button
                    type="button"
                    variant="default"
                    leadingVisual={UploadIcon}
                    onClick={() => fileInputRef.current?.click()}
                >
                    上传文件
                </Button>
            </div>
            <div className="tool-instant__row">
                <TextInput
                    block
                    readOnly
                    monospace
                    className="tool-instant__output"
                    value={digest}
                    placeholder="…"
                    aria-label="MD5 计算结果"
                    onFocus={(e) => e.currentTarget.select()}
                />
                <div className="tool-instant__actions">
                    <SegmentedControl
                        aria-label="MD5 输出大小写"
                        size="medium"
                        onChange={(idx) => setUpper(idx === 1)}
                    >
                        <SegmentedControl.Button selected={!upper}>
                            a
                        </SegmentedControl.Button>
                        <SegmentedControl.Button selected={upper}>
                            A
                        </SegmentedControl.Button>
                    </SegmentedControl>
                    <Button
                        type="button"
                        variant="primary"
                        leadingVisual={copied ? CheckIcon : CopyIcon}
                        onClick={copyDigest}
                        disabled={!digest}
                    >
                        复制
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function ToolsHub({ tools }: Props) {
    const [query, setQuery] = useState('');
    const [counts, setCounts] = useState<Record<string, number>>({});

    useEffect(() => {
        let active = true;
        const keys = tools.map((t) => `tool:${t.id}`);
        if (keys.length > 0) {
            void fetchStats(keys).then((res) => {
                if (active && res) setCounts(res);
            });
        }
        const onUpdate = (ev: Event) => {
            const detail = (ev as CustomEvent<{ key: string; count: number }>).detail;
            if (!detail || !detail.key.startsWith('tool:')) return;
            setCounts((prev) => ({ ...prev, [detail.key]: detail.count }));
        };
        window.addEventListener('stats-update', onUpdate);
        return () => {
            active = false;
            window.removeEventListener('stats-update', onUpdate);
        };
    }, [tools]);

    const sorted = useMemo(
        () => [...tools].sort((a, b) => (b.idx ?? 0) - (a.idx ?? 0)),
        [tools],
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return sorted;
        return sorted.filter((t) => {
            const hay = `${t.title} ${t.description ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase();
            return hay.includes(q);
        });
    }, [sorted, query]);

    return (
        <PrimerRoot>
            <div className="tools-hub">
                <div className="blog__header">
                    <h1 className="blog__title">工具</h1>
                    <CounterLabel>{filtered.length}</CounterLabel>
                </div>

                <div className="blog__controls">
                    <div className="blog__search tools-search">
                        <TextInput
                            leadingVisual={SearchIcon}
                            value={query}
                            maxLength={MAX_INPUT_LEN}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="搜索工具名称或标签…"
                            aria-label="搜索工具"
                            block
                            trailingAction={
                                query ? (
                                    <TextInput.Action
                                        type="button"
                                        onClick={() => setQuery('')}
                                        icon={XIcon}
                                        aria-label="清空"
                                        tooltipDirection="nw"
                                    />
                                ) : undefined
                            }
                        />
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="primer-blankslate" role="status">
                        <span className="primer-blankslate__icon" aria-hidden="true">
                            <SearchIcon size={24} />
                        </span>
                        <h2 className="primer-blankslate__heading">
                            {query ? '未找到匹配的工具' : '暂无工具'}
                        </h2>
                        <p className="primer-blankslate__desc">
                            {query
                                ? `没有包含“${query}”的工具名称或标签，尝试更换关键词。`
                                : '当前还没有可用的工具。'}
                        </p>
                        {query && (
                            <Button
                                type="button"
                                size="small"
                                onClick={() => setQuery('')}
                            >
                                清空搜索条件
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="tools-grid">
                        {filtered.map((tool, idx) =>
                            !tool.has_page ? (
                                <div
                                    key={tool.id}
                                    className="tool-card tool-card--instant primer-enter"
                                    style={{ animationDelay: `${idx * 35}ms` }}
                                >
                                    <div className="tool-card__head">
                                        <span className="tool-card__icon" aria-hidden="true">
                                            <ZapIcon size={16} />
                                        </span>
                                        <h2 className="tool-card__title">{tool.title}</h2>
                                        {tool.badge && (
                                            <Label size="small">{tool.badge}</Label>
                                        )}
                                    </div>
                                    {((counts[`tool:${tool.id}`] ?? 0) > 0 ||
                                        (tool.tags && tool.tags.length > 0)) && (
                                        <div className="tool-card__meta">
                                            {(counts[`tool:${tool.id}`] ?? 0) > 0 && (
                                                <span className="blog-card__stat">
                                                    <PulseIcon size={16} />
                                                    <span>{formatCompactCount(counts[`tool:${tool.id}`])}</span>
                                                </span>
                                            )}
                                            {tool.tags &&
                                                tool.tags.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className={`primer-label primer-label--${getTagTone(tag)}`}
                                                    >
                                                        {tag}
                                                    </span>
                                                ))}
                                        </div>
                                    )}
                                    {tool.description && (
                                        <p className="tool-card__desc">{tool.description}</p>
                                    )}
                                    {tool.id === 'md5' && (
                                        <InstantMd5Box placeholder={tool.placeholder} />
                                    )}
                                </div>
                            ) : (
                                <a
                                    key={tool.id}
                                    className="tool-card primer-enter"
                                    style={{ animationDelay: `${idx * 35}ms` }}
                                    href={
                                        tool.href
                                            ? tool.href.endsWith('/')
                                                ? tool.href
                                                : `${tool.href}/`
                                            : `/tools/${tool.id}/`
                                    }
                                >
                                    <div className="tool-card__head">
                                        <span className="tool-card__icon" aria-hidden="true">
                                            <CodeSquareIcon size={16} />
                                        </span>
                                        <h2 className="tool-card__title">{tool.title}</h2>
                                        {tool.badge && (
                                            <Label size="small">{tool.badge}</Label>
                                        )}
                                        <span className="tool-card__ext" aria-hidden="true">
                                            <ChevronRightIcon size={16} />
                                        </span>
                                    </div>
                                    {((counts[`tool:${tool.id}`] ?? 0) > 0 ||
                                        (tool.tags && tool.tags.length > 0)) && (
                                        <div className="tool-card__meta">
                                            {(counts[`tool:${tool.id}`] ?? 0) > 0 && (
                                                <span className="blog-card__stat">
                                                    <PulseIcon size={16} />
                                                    <span>{formatCompactCount(counts[`tool:${tool.id}`])}</span>
                                                </span>
                                            )}
                                            {tool.tags &&
                                                tool.tags.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className={`primer-label primer-label--${getTagTone(tag)}`}
                                                    >
                                                        {tag}
                                                    </span>
                                                ))}
                                        </div>
                                    )}
                                    {tool.description && (
                                        <p className="tool-card__desc">{tool.description}</p>
                                    )}
                                </a>
                            ),
                        )}
                    </div>
                )}
            </div>
        </PrimerRoot>
    );
}
