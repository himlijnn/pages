import { Button, ButtonGroup, CounterLabel, Label, Textarea } from '@primer/react';
import {
    CheckIcon,
    CopyIcon,
    DownloadIcon,
    TrashIcon,
    UploadIcon,
} from '@primer/octicons-react';
import { useMemo, useRef, useState } from 'react';
import { md5 } from '../utils/md5';
import PrimerRoot from './PrimerRoot';

interface UnPair {
    key: string;
    value: string;
}

const encoder = new TextEncoder();

/** 标准 UTF-8 字节字典序降序（与 memcmp + 长度比较一致） */
function compareKeysDesc(k1: string, k2: string): number {
    const b1 = encoder.encode(k1);
    const b2 = encoder.encode(k2);
    const len = Math.min(b1.length, b2.length);
    for (let i = 0; i < len; i++) {
        if (b1[i] > b2[i]) return -1;
        if (b1[i] < b2[i]) return 1;
    }
    if (b1.length > b2.length) return -1;
    if (b1.length < b2.length) return 1;
    return 0;
}

function parseAndSortUn(xml: string): { result: string; hash: string; count: number } {
    const re = /<key>([\s\S]*?)<\/key>\s*<integer>([\s\S]*?)<\/integer>/g;
    const pairs: UnPair[] = [];
    let match: RegExpExecArray | null;
    while ((match = re.exec(xml)) !== null) {
        pairs.push({ key: match[1], value: match[2] });
    }
    pairs.sort((a, b) => compareKeysDesc(a.key, b.key));
    const result = pairs.map((p) => `${p.key}&${p.value}`).join('$');
    const hash = result ? md5(result) : '';
    return { result, hash, count: pairs.length };
}

export default function ArcaeaUnTool() {
    const [xml, setXml] = useState('');
    const [fileName, setFileName] = useState('');
    const [copied, setCopied] = useState(false);
    const [copiedMd5, setCopiedMd5] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const { result, hash, count } = useMemo(() => parseAndSortUn(xml), [xml]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        setFileName(file.name);
        setXml(text);
        e.target.value = '';
    };

    const handleCopy = async () => {
        if (!result) return;
        try {
            await navigator.clipboard.writeText(result);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            /* ignore */
        }
    };

    const handleCopyMd5 = async () => {
        if (!hash) return;
        try {
            await navigator.clipboard.writeText(hash);
            setCopiedMd5(true);
            window.setTimeout(() => setCopiedMd5(false), 1500);
        } catch {
            /* ignore */
        }
    };

    const handleDownload = () => {
        if (!result) return;
        const blob = new Blob([result], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'un_za.txt';
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <PrimerRoot>
            <div className="codec-tool">
                <section className="arc-pbox">
                    <div className="arc-pbox__header">
                        <div className="arc-pbox__heading-group">
                            <label className="arc-pbox__title" htmlFor="un-input">
                                输入 un(.plist) 内容
                            </label>
                            {fileName && (
                                <Label variant="secondary" size="small">
                                    {fileName}
                                </Label>
                            )}
                        </div>
                        <div className="arc-pbox__actions">
                            <input
                                ref={fileInputRef}
                                type="file"
                                className="tool-instant__file-hidden"
                                onChange={handleFileChange}
                                aria-label="选择 un 文件"
                            />
                            <ButtonGroup>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={UploadIcon}
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    上传
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={TrashIcon}
                                    onClick={() => {
                                        setXml('');
                                        setFileName('');
                                    }}
                                    disabled={!xml}
                                >
                                    清空
                                </Button>
                            </ButtonGroup>
                        </div>
                    </div>
                    <div className="arc-pbox__body">
                        <Textarea
                            id="un-input"
                            block
                            rows={6}
                            resize="vertical"
                            value={xml}
                            onChange={(e) => {
                                setFileName('');
                                setXml(e.target.value);
                            }}
                            placeholder={
                                '输入内容或上传文件\n<key>aegleseeker|2|103</key>\n<integer>1</integer>\n…'
                            }
                            spellCheck={false}
                            style={{ fontFamily: 'var(--fontStack-monospace)' }}
                        />
                    </div>
                </section>

                <section className="arc-pbox">
                    <div className="arc-pbox__header">
                        <div className="arc-pbox__heading-group">
                            <h3 className="arc-pbox__title">Z-A 字典排序并处理</h3>
                            {count > 0 && <CounterLabel>{count} 项</CounterLabel>}
                        </div>
                        <div className="arc-pbox__actions">
                            <ButtonGroup>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={copied ? CheckIcon : CopyIcon}
                                    onClick={handleCopy}
                                    disabled={!result}
                                >
                                    {copied ? '已复制' : '复制'}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="primary"
                                    leadingVisual={DownloadIcon}
                                    onClick={handleDownload}
                                    disabled={!result}
                                >
                                    下载
                                </Button>
                            </ButtonGroup>
                        </div>
                    </div>
                    <div className="arc-pbox__body">
                        <Textarea
                            id="un-output"
                            block
                            rows={5}
                            resize="vertical"
                            value={result}
                            readOnly
                            placeholder={
                                'Z-A 降序排列并拼接为 key&value$\naegleseeker|2|103&1$\n…'
                            }
                            spellCheck={false}
                            style={{
                                fontFamily: 'var(--fontStack-monospace)',
                                backgroundColor: 'var(--bgColor-muted)',
                            }}
                        />
                    </div>
                </section>

                <section className="arc-pbox">
                    <div className="arc-pbox__header">
                        <div className="arc-pbox__heading-group">
                            <h3 className="arc-pbox__title">计算 un_k</h3>
                        </div>
                        <div className="arc-pbox__actions">
                            <Button
                                type="button"
                                size="small"
                                leadingVisual={copiedMd5 ? CheckIcon : CopyIcon}
                                onClick={handleCopyMd5}
                                disabled={!hash}
                            >
                                {copiedMd5 ? '已复制' : '复制'}
                            </Button>
                        </div>
                    </div>
                    <div className="arc-pbox__body">
                        <div className="tool-instant__result">
                            <code className="tool-instant__code">{hash || '…'}</code>
                        </div>
                    </div>
                </section>
            </div>
        </PrimerRoot>
    );
}
