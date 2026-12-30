import { Banner, Button, ButtonGroup, Dialog, Textarea } from '@primer/react';
import {
    CheckCircleFillIcon,
    CheckIcon,
    CopyIcon,
    DownloadIcon,
    InfoIcon,
    SyncIcon,
    TrashIcon,
    UploadIcon,
} from '@primer/octicons-react';
import type React from 'react';
import { useRef, useState } from 'react';
import type { ValidationIssue } from '../../utils/arcaeaDataSchema';

interface Props {
    title: string;
    jsonText: string;
    fileName: string;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
    pendingRequiredCount?: number;
    onRevealValidation?: () => void;
    onImport: (raw: string) => string[];
    onReset: () => void;
    onClear: () => void;
    importPlaceholder?: string;
    topSlot?: React.ReactNode;
}

export default function JsonPreviewPanel({
    title,
    jsonText,
    fileName,
    errors,
    warnings,
    pendingRequiredCount = 0,
    onRevealValidation,
    onImport,
    onReset,
    onClear,
    importPlaceholder = '{\n  ...\n}',
    topSlot,
}: Props) {
    const [copied, setCopied] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [importText, setImportText] = useState('');
    const [importError, setImportError] = useState('');
    const [importNotices, setImportNotices] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleCopy = async () => {
        if (pendingRequiredCount > 0) onRevealValidation?.();
        try {
            await navigator.clipboard.writeText(jsonText);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            /* ignore */
        }
    };

    const handleDownload = () => {
        if (pendingRequiredCount > 0) onRevealValidation?.();
        const blob = new Blob([jsonText + '\n'], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
    };

    const applyImport = (raw: string) => {
        try {
            const notices = onImport(raw);
            setImportNotices(notices);
            setImportError('');
            setImportText('');
            setShowImport(false);
        } catch (err) {
            setImportError(err instanceof Error ? err.message : 'JSON 解析失败');
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        e.target.value = '';
        applyImport(text);
    };

    const handleReset = () => {
        setImportNotices([]);
        onReset();
    };

    const handleClear = () => {
        setImportNotices([]);
        onClear();
    };

    const lineCount = jsonText.split('\n').length;

    return (
        <aside className="arc-pane" aria-label="校验状态与 JSON 输出">
            <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json,text/plain"
                className="tool-instant__file-hidden"
                onChange={handleFileUpload}
                aria-label="上传 JSON 文件导入"
            />

            {/* 1. 实时格式校验诊断 */}
            {errors.length > 0 ? (
                <Banner
                    variant="critical"
                    title={`格式错误 (${errors.length})`}
                    description={
                        <ul className="arc-diag-list">
                            {errors.map((err, i) => (
                                <li key={`${err.path}-${i}`}>
                                    <strong>{err.label}：</strong>
                                    <span>{err.message}</span>
                                </li>
                            ))}
                        </ul>
                    }
                />
            ) : warnings.length > 0 ? (
                <Banner
                    variant="warning"
                    title={`规范校验提示 (${warnings.length})`}
                    description={
                        <ul className="arc-diag-list">
                            {warnings.map((w, i) => (
                                <li key={`${w.path}-${i}`}>
                                    <strong>{w.label}：</strong>
                                    <span>{w.message}</span>
                                </li>
                            ))}
                        </ul>
                    }
                />
            ) : pendingRequiredCount > 0 ? (
                <div className="arc-status-draft" role="status">
                    <InfoIcon size={16} />
                    <span>已清空，待填 {pendingRequiredCount} 项</span>
                </div>
            ) : (
                <div className="arc-status-ok" role="status">
                    <CheckCircleFillIcon size={16} />
                    <span>格式正确</span>
                </div>
            )}

            {errors.length > 0 && warnings.length > 0 && (
                <Banner
                    variant="warning"
                    title={`另有 ${warnings.length} 条规范提示`}
                    description={
                        <ul className="arc-diag-list">
                            {warnings.map((w, i) => (
                                <li key={`${w.path}-${i}`}>
                                    <strong>{w.label}：</strong>
                                    <span>{w.message}</span>
                                </li>
                            ))}
                        </ul>
                    }
                />
            )}

            {importNotices.length > 0 && (
                <Banner
                    variant="info"
                    title={`导入类型检查记录 (${importNotices.length})`}
                    onDismiss={() => setImportNotices([])}
                    description={
                        <ul className="arc-diag-list">
                            {importNotices.map((n, i) => (
                                <li key={i}>{n}</li>
                            ))}
                        </ul>
                    }
                />
            )}

            {/* 2. 可选附加预览槽位（如 Unlocks 游戏内实时预览） */}
            {topSlot}

            {/* 3. Primer Code Output Box */}
            <section className={`arc-pbox arc-json-box${errors.length > 0 ? ' has-error' : ''}`}>
                <div className="arc-pbox__header">
                    <div className="arc-pbox__heading-group">
                        <h3 className="arc-pbox__title">{title}</h3>
                    </div>
                    <div className="arc-pbox__actions">
                        <ButtonGroup>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={UploadIcon}
                                onClick={() => {
                                    setImportError('');
                                    setShowImport(true);
                                }}
                            >
                                导入
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={SyncIcon}
                                onClick={handleReset}
                            >
                                重置
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={TrashIcon}
                                onClick={handleClear}
                            >
                                清空
                            </Button>
                        </ButtonGroup>
                        <ButtonGroup>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={copied ? CheckIcon : CopyIcon}
                                onClick={handleCopy}
                            >
                                {copied ? '已复制' : '复制'}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="primary"
                                leadingVisual={DownloadIcon}
                                onClick={handleDownload}
                            >
                                下载
                            </Button>
                        </ButtonGroup>
                    </div>
                </div>

                <div className="arc-json-box__meta">
                    <code>{fileName}</code>
                    {errors.length > 0 && (
                        <span className="arc-json-box__err-hint">
                            含未修复的类型错误，已暂用默认值占位输出
                        </span>
                    )}
                </div>

                <textarea
                    className="arc-json-box__code"
                    value={jsonText}
                    readOnly
                    spellCheck={false}
                    aria-label={title}
                />
            </section>

            {/* 4. Primer 导入 JSON Dialog */}
            {showImport && (
                <Dialog
                    title={`导入 ${title}`}
                    subtitle="粘贴单个对象 JSON（同时兼容 unlocks / maps 顶层包装结构），导入时将自动检查字段类型"
                    width="xlarge"
                    onClose={() => setShowImport(false)}
                    footerButtons={[
                        {
                            buttonType: 'default',
                            content: '从文件选择…',
                            onClick: () => fileInputRef.current?.click(),
                        },
                        {
                            buttonType: 'default',
                            content: '取消',
                            onClick: () => setShowImport(false),
                        },
                        {
                            buttonType: 'primary',
                            content: '解析并回填',
                            disabled: !importText.trim(),
                            onClick: () => applyImport(importText),
                        },
                    ]}
                >
                    <div className="arc-import-dialog">
                        <Textarea
                            block
                            rows={10}
                            resize="vertical"
                            value={importText}
                            onChange={(e) => setImportText(e.target.value)}
                            placeholder={importPlaceholder}
                            spellCheck={false}
                            style={{ fontFamily: 'var(--fontStack-monospace)' }}
                        />
                        {importError && (
                            <Banner
                                variant="critical"
                                title="JSON 解析失败"
                                description={importError}
                            />
                        )}
                    </div>
                </Dialog>
            )}
        </aside>
    );
}
