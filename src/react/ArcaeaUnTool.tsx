import { Button, ButtonGroup, CounterLabel, Label, TextInput, Textarea } from '@primer/react';
import {
    CheckIcon,
    CopyIcon,
    DownloadIcon,
    TrashIcon,
    UploadIcon,
} from '@primer/octicons-react';
import { useMemo, useRef, useState } from 'react';
import { copyText } from '../utils/clipboard';
import { md5 } from '../utils/md5';
import { recordToolCopy } from '../utils/stats';
import PrimerRoot from './PrimerRoot';
import { ResizableSplit } from './arcaea-data/PrimerFormPrimitives';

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
        if (await copyText(result)) {
            setCopied(true);
            void recordToolCopy('arcaea-un');
            window.setTimeout(() => setCopied(false), 1500);
        }
    };

    const handleCopyMd5 = async () => {
        if (!hash) return;
        if (await copyText(hash)) {
            setCopiedMd5(true);
            void recordToolCopy('arcaea-un');
            window.setTimeout(() => setCopiedMd5(false), 1500);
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
            <div className="arcdata-tool">
                <ResizableSplit
                    left={
                        <div className="arc-form">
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
                                                variant="danger"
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
                                        rows={14}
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
                        </div>
                    }
                    right={
                        <aside className="arc-pane" aria-label="计算结果与排序输出">
                            <section className="arc-pbox">
                                <div className="arc-pbox__header">
                                    <div className="arc-pbox__heading-group">
                                        <h3 className="arc-pbox__title">计算 un_k</h3>
                                    </div>
                                    <div className="arc-pbox__actions">
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="default"
                                            leadingVisual={copiedMd5 ? CheckIcon : CopyIcon}
                                            onClick={handleCopyMd5}
                                            disabled={!hash}
                                        >
                                            复制
                                        </Button>
                                    </div>
                                </div>
                                <div className="arc-pbox__body">
                                    <TextInput
                                        block
                                        readOnly
                                        monospace
                                        className="tool-instant__output"
                                        value={hash}
                                        placeholder="…"
                                        aria-label="un_k 计算结果"
                                        onFocus={(e) => e.currentTarget.select()}
                                    />
                                </div>
                            </section>

                            <section className="arc-pbox arc-json-box">
                                <div className="arc-pbox__header">
                                    <div className="arc-pbox__heading-group">
                                        <h3 className="arc-pbox__title">Z-A 字典排序</h3>
                                        {count > 0 && <CounterLabel>{count}</CounterLabel>}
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
                                                复制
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
                                <div className="arc-json-box__meta">
                                    <code>un_za.txt</code>
                                </div>
                                <div className="arc-json-box__body">
                                    <Textarea
                                        id="un-output"
                                        className="arc-json-box__code"
                                        block
                                        rows={14}
                                        resize="vertical"
                                        value={result}
                                        readOnly
                                        placeholder="…"
                                        spellCheck={false}
                                        aria-label="Z-A 字典排序并处理输出"
                                    />
                                </div>
                            </section>
                        </aside>
                    }
                />
            </div>
        </PrimerRoot>
    );
}
