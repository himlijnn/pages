import {
    Banner,
    Button,
    ButtonGroup,
    Dialog,
    Textarea,
} from '@primer/react';
import {
    BookIcon,
    CheckIcon,
    CopyIcon,
    DownloadIcon,
    TrashIcon,
    UploadIcon,
} from '@primer/octicons-react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '../../utils/clipboard';
import { recordToolCopy } from '../../utils/stats';
import type { ValidationIssue } from '../../utils/arcaeaDataSchema';

interface Props {
    title: string;
    toolId?: string;
    jsonText: string;
    fileName: string;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
    pendingRequiredCount?: number;
    needsConfirm?: boolean;
    onRevealValidation?: () => void;
    onImport: (raw: string) => string[];
    onReset: () => void;
    onClear: () => void;
    importPlaceholder?: string;
    topSlot?: React.ReactNode;
}

export default function JsonPreviewPanel({
    title,
    toolId,
    jsonText,
    fileName,
    errors,
    warnings,
    pendingRequiredCount = 0,
    needsConfirm = true,
    onRevealValidation,
    onImport,
    onReset,
    onClear,
    importPlaceholder = '{\n  ...\n}',
    topSlot,
}: Props) {
    const [copied, setCopied] = useState(false);
    const [pendingAction, setPendingAction] = useState<'clear' | 'example' | null>(null);
    const [showImport, setShowImport] = useState(false);
    const [importText, setImportText] = useState('');
    const [importError, setImportError] = useState('');
    const [importNotices, setImportNotices] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const confirmTimerRef = useRef<number | null>(null);

    const cancelConfirm = () => {
        setPendingAction(null);
        if (confirmTimerRef.current !== null) {
            window.clearTimeout(confirmTimerRef.current);
            confirmTimerRef.current = null;
        }
    };

    const armConfirm = (action: 'clear' | 'example') => {
        setPendingAction(action);
        if (confirmTimerRef.current !== null) {
            window.clearTimeout(confirmTimerRef.current);
        }
        confirmTimerRef.current = window.setTimeout(() => {
            setPendingAction(null);
            confirmTimerRef.current = null;
        }, 3000);
    };

    useEffect(() => {
        if (!needsConfirm) cancelConfirm();
    }, [needsConfirm]);

    useEffect(() => {
        return () => {
            if (confirmTimerRef.current !== null) {
                window.clearTimeout(confirmTimerRef.current);
            }
        };
    }, []);

    const handleCopy = async () => {
        if (pendingRequiredCount > 0) onRevealValidation?.();
        if (await copyText(jsonText)) {
            setCopied(true);
            if (toolId) void recordToolCopy(toolId);
            window.setTimeout(() => setCopied(false), 1500);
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
        if (needsConfirm && pendingAction !== 'example') {
            armConfirm('example');
            return;
        }
        cancelConfirm();
        setImportNotices([]);
        onReset();
    };

    const handleClear = () => {
        if (needsConfirm && pendingAction !== 'clear') {
            armConfirm('clear');
            return;
        }
        cancelConfirm();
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

            {/* 1. 实时格式校验诊断（单 Banner 呈现最高优先级状态，避免多个 Banner 堆叠） */}
            {errors.length > 0 ? (
                <Banner
                    variant="critical"
                    title={
                        warnings.length > 0
                            ? `格式错误 (${errors.length}) · 另有 ${warnings.length} 条规范提示`
                            : `格式错误 (${errors.length})`
                    }
                    description={
                        <>
                            <ul className="arc-diag-list">
                                {errors.map((err, i) => (
                                    <li key={`${err.path}-${i}`}>
                                        <strong>{err.label}：</strong>
                                        <span>{err.message}</span>
                                    </li>
                                ))}
                            </ul>
                            {warnings.length > 0 && (
                                <ul className="arc-diag-list">
                                    {warnings.map((w, i) => (
                                        <li key={`w-${w.path}-${i}`}>
                                            <strong>[提示] {w.label}：</strong>
                                            <span>{w.message}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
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
            ) : importNotices.length > 0 ? (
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
            ) : pendingRequiredCount > 0 ? (
                <Banner
                    variant="info"
                    hideTitle
                    title="待填写"
                    description={`待填 ${pendingRequiredCount} 项`}
                />
            ) : (
                <Banner
                    variant="success"
                    hideTitle
                    title="格式正确"
                    description="格式正确"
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
                                    cancelConfirm();
                                    setImportError('');
                                    setShowImport(true);
                                }}
                            >
                                导入
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={BookIcon}
                                onClick={handleReset}
                            >
                                {pendingAction === 'example' ? '确认示例' : '示例'}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="danger"
                                leadingVisual={TrashIcon}
                                onClick={handleClear}
                            >
                                {pendingAction === 'clear' ? '确认清空' : '清空'}
                            </Button>
                        </ButtonGroup>
                        <ButtonGroup>
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={copied ? CheckIcon : CopyIcon}
                                onClick={handleCopy}
                            >
                                复制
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

                <div className="arc-json-box__body">
                    <Textarea
                        className="arc-json-box__code"
                        block
                        rows={16}
                        resize="vertical"
                        value={jsonText}
                        readOnly
                        spellCheck={false}
                        aria-label={title}
                    />
                </div>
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
                        <div className="arc-import-dialog__toolbar">
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={UploadIcon}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                从文件选择…
                            </Button>
                        </div>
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
