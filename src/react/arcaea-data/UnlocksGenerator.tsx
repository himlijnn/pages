import { Banner, Button, IconButton, Label, SegmentedControl } from '@primer/react';
import { ChevronDownIcon, ChevronRightIcon, InboxIcon, PlusIcon, TrashIcon } from '@primer/octicons-react';
import { useMemo, useState } from 'react';
import checkImg from '../../assets/unlock/check.png';
import checkboxImg from '../../assets/unlock/checkbox.png';
import orArrowImg from '../../assets/unlock/or_arrow.png';
import shadowImg from '../../assets/unlock/shadow.png';
import {
    DIFFICULTIES,
    PARTNER_NAMES,
    UNLOCK_CONDITION_TYPES,
    UNLOCK_GRADE_NAMES,
    UNLOCK_GRADES,
    UNLOCK_LAMPS,
} from '../../utils/arcaeaDataPresets';
import {
    buildUnlockJson,
    createDefaultCondition,
    createDefaultUnlockState,
    createEmptyUnlockState,
    normalizeUnlockState,
    parseUnlockJson,
    type FieldIssueMap,
    type UnlockConditionState,
    type UnlockState,
} from '../../utils/arcaeaDataSchema';
import JsonPreviewPanel from './JsonPreviewPanel';
import {
    PrimerCheckboxField,
    PrimerSection,
    PrimerSelectField,
    PrimerTextField,
    ResizableSplit,
    useClearedValidation,
} from './PrimerFormPrimitives';
import { usePersistedState } from './usePersistedState';

function assetSrc(mod: string | { src: string }): string {
    return typeof mod === 'string' ? mod : mod.src;
}

const UNLOCK_ASSETS = {
    checkbox: assetSrc(checkboxImg),
    check: assetSrc(checkImg),
    orArrow: assetSrc(orArrowImg),
    shadow: assetSrc(shadowImg),
};

function diffShort(rc: number): string {
    const d = DIFFICULTIES.find((x) => x.ratingClass === rc);
    return d ? d.short : String(rc);
}

function safeIntDisplay(raw: string | undefined, fallback = '0'): string {
    const t = (raw ?? '').trim();
    return t || fallback;
}

interface PreviewPart {
    text: string;
    accent?: boolean;
}

/**
 * 依据 7310c.so 反编译结果还原各 UnlockCondition 子类的文本模板与高亮规则：
 * - 仅重写了 vtable[5] (getShortcutInfo) 的类型会拆分 condition_text_bold（高亮紫色）：
 *   type 1 (SongClear), type 2 (SongPlay), type 3 (PlaySongTimes),
 *   type 8 (SongSpecificLamp), type 10 (ReadStory), type 80 (HideDifficultySongPlay)
 * - 评级括号使用全角「...」(sub_E5C5F0)
 * - 单曲条件难度带方括号 [PST]/[PRS]/[FTR]/[BYD]/[ETR] (sub_1791830)；
 *   难度计数条件 (type 9, 113) 不带方括号 (PST/PRS/FTR/BYD/ETR)
 * - UnlockUi (sub_F00EF4) 显式跳过 type 80 与 type 110
 */
function formatConditionPreview(
    c: UnlockConditionState,
    lang: 'zh' | 'en',
    targetSongId = '',
): { parts: PreviewPart[]; hidden?: boolean } {
    const song = c.song_id?.trim() || '???';
    const diff = diffShort(c.song_difficulty ?? 2);
    const grade = c.grade ?? 0;
    const gradeText = UNLOCK_GRADE_NAMES[grade] ?? '?';
    const targetId = targetSongId.trim().toLowerCase();

    switch (c.type) {
        case 0: {
            const cred = safeIntDisplay(c.credit, '0');
            return {
                parts: [{ text: lang === 'zh' ? `${cred} 残片` : `${cred} Fragments` }],
            };
        }
        case 1:
            return {
                parts:
                    lang === 'zh'
                        ? grade === 0
                            ? [{ text: '通关 ' }, { text: song, accent: true }, { text: ` [${diff}]` }]
                            : [
                                { text: `以 「${gradeText}」 或以上成绩通关 ` },
                                { text: song, accent: true },
                                { text: ` [${diff}]` },
                            ]
                        : grade === 0
                            ? [{ text: 'Clear ' }, { text: song, accent: true }, { text: ` [${diff}]` }]
                            : [
                                { text: 'Clear ' },
                                { text: song, accent: true },
                                { text: ` [${diff}] with Grade 「${gradeText}」 or above` },
                            ],
            };
        case 2:
            return {
                parts:
                    lang === 'zh'
                        ? [{ text: '游玩 ' }, { text: song, accent: true }, { text: ` [${diff}]` }]
                        : [{ text: 'Play ' }, { text: song, accent: true }, { text: ` [${diff}]` }],
            };
        case 3: {
            const times = safeIntDisplay(c.times, '1');
            return {
                parts:
                    lang === 'zh'
                        ? grade === 0
                            ? [
                                { text: '通关 ' },
                                { text: song, accent: true },
                                { text: ` [${diff}] ${times}回 (0/${times})` },
                            ]
                            : [
                                { text: `以 「${gradeText}」 或以上成绩通关 ` },
                                { text: song, accent: true },
                                { text: ` [${diff}] ${times}回 (0/${times})` },
                            ]
                        : grade === 0
                            ? [
                                { text: 'Clear ' },
                                { text: song, accent: true },
                                { text: ` [${diff}] ${times} times. (0/${times})` },
                            ]
                            : [
                                { text: 'Clear ' },
                                { text: song, accent: true },
                                {
                                    text: ` [${diff}] with Grade 「${gradeText}」 or above ${times} times. (0/${times})`,
                                },
                            ],
            };
        }
        case 5: {
            const num = Number((c.rating ?? '').trim());
            const ptt = Number.isFinite(num) ? (num / 100).toFixed(3) : '?.???';
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? `个人游玩潜力值 ${ptt} 或以上`
                                : `Obtain Potential ${ptt} or above`,
                    },
                ],
            };
        }
        case 6: {
            const cnt = safeIntDisplay(c.count, '1');
            const lv = `${safeIntDisplay(c.rating, '1')}${c.ratingPlus ? '+' : ''}`;
            const noun = cnt === '1' ? 'song' : 'songs';
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? grade === 0
                                    ? `通关${cnt}首${lv}难度曲目`
                                    : `以「${gradeText}」或更高的成绩通关${cnt}次难度${lv}的曲目`
                                : grade === 0
                                    ? `Clear ${cnt} level ${lv} ${noun}`
                                    : `Clear ${cnt} level ${lv} ${noun} with Grade 「${gradeText}」 or above`,
                    },
                ],
            };
        }
        case 7:
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? `解锁${song} [${diff}]`
                                : `Unlock ${song} [${diff}]`,
                    },
                ],
            };
        case 8: {
            if ((c.lamp ?? 2) !== 2) {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? `（lamp=${c.lamp} 在游戏内返回空字符串）`
                                    : `(lamp=${c.lamp} renders empty in-game)`,
                        },
                    ],
                    hidden: true,
                };
            }
            return {
                parts:
                    lang === 'zh'
                        ? [
                            { text: 'FULL RECALL通关' },
                            { text: song, accent: true },
                            { text: ` [${diff}]` },
                        ]
                        : [
                            { text: 'Clear ' },
                            { text: song, accent: true },
                            { text: ` [${diff}] with a Full Recall` },
                        ],
            };
        }
        case 9: {
            const cnt = safeIntDisplay(c.count, '1');
            const dName = diffShort(c.difficulty ?? 2);
            const noun = cnt === '1' ? 'song' : 'songs';
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? grade === 0
                                    ? `通关${cnt}次${dName}曲目`
                                    : `以「${gradeText}」或更高的成绩通关${cnt}次${dName}曲目`
                                : grade === 0
                                    ? `Clear ${cnt} ${dName} ${noun}`
                                    : `Clear ${cnt} ${dName} ${noun} with Grade 「${gradeText}」 or above`,
                    },
                ],
            };
        }
        case 10: {
            const sid = `${safeIntDisplay(c.major, '0')}-${safeIntDisplay(c.minor, '0')}`;
            return {
                parts:
                    lang === 'zh'
                        ? [{ text: '阅读剧情【' }, { text: sid, accent: true }, { text: '】' }]
                        : [{ text: "Read '" }, { text: sid, accent: true }, { text: "'" }],
            };
        }
        case 80:
            return {
                parts:
                    lang === 'zh'
                        ? [
                            { text: '游玩 ' },
                            { text: song, accent: true },
                            { text: ` [${diff}]` },
                        ]
                        : [
                            { text: 'Play ' },
                            { text: song, accent: true },
                            { text: ` [${diff}]` },
                        ],
                hidden: true,
            };
        case 101:
        case 114:
        case 115: {
            // sub_7A92C4: UnlockConditionSpecialSeal / KonzetsuChain / KonzetsuPrechallenge 共用同一文案函数，按目标 songId 分支
            if (targetId === 'grievouslady') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '使用对立游玩Axium Crisis并获得更高的回忆率'
                                    : 'Achieve a high Recollection Rate on Axium Crisis with Tairitsu',
                        },
                    ],
                };
            }
            if (targetId === 'fractureray') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '使用封印状态的光 (Zero)游玩Ether Strike并获得更高的回忆率'
                                    : 'Achieve a high Recollection Rate on Ether Strike with Hikari (Zero) sealed',
                        },
                    ],
                };
            }
            if (targetId === 'designant') {
                return {
                    parts: [{ text: lang === 'zh' ? '探究Designant.' : 'Experience Designant.' }],
                };
            }
            if (targetId === 'deinosphainein') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '经历DEINOS PHAINEIN'
                                    : 'Experience DEINOS PHAINEIN',
                        },
                    ],
                };
            }
            if (targetId === 'undyingmacula') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '找到她日志中的页面'
                                    : 'Find the entries of her journal',
                        },
                    ],
                };
            }
            return {
                parts: [{ text: '???' }],
            };
        }
        case 102: {
            if (targetId === 'equilibrium') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '以 EX 评级通关 5 次 / 使用包含“困难”的技能通关'
                                    : "Clear with EX grade 5 times / Clear with a 'HARD' skill",
                        },
                    ],
                };
            }
            if (targetId === 'antagonism') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '以 AA 评级通关 5 次 / 通关时最高连击数不低于 300'
                                    : 'Clear with AA grade 5 times / Clear with over 300 max combo',
                        },
                    ],
                };
            }
            if (targetId === 'dantalion') {
                return {
                    parts: [
                        {
                            text:
                                lang === 'zh'
                                    ? '依照下列顺序通关：《Equilibrium》, 《Antagonism》,《Dantalion》'
                                    : 'Clear Equilibrium, Antagonism, and Dantalion in sequence',
                        },
                    ],
                };
            }
            if (targetId === 'ifi') {
                return {
                    parts: [{ text: lang === 'zh' ? '通关《#1f1e33》' : 'Clear #1f1e33' }],
                };
            }
            return {
                parts: [{ text: '???' }],
            };
        }
        case 103: {
            const rawId = (c.id ?? '').trim();
            const numId = /^\d+$/.test(rawId) ? Number(rawId) : NaN;
            const partner = Number.isFinite(numId) ? PARTNER_NAMES[numId] : undefined;
            const pname = partner ? partner[lang] : `#${rawId || '?'}`;
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? `选择搭档「${pname}」`
                                : `Select the Partner '${pname}'`,
                    },
                ],
            };
        }
        case 104:
            return {
                parts: [{ text: '???' }],
            };
        case 105:
            return {
                parts: [{ text: '???' }],
                hidden: true,
            };
        case 106:
            return {
                parts: [{ text: '???' }],
                hidden: true,
            };
        case 107:
            return {
                parts: [{ text: '_ _ _ _ _ _ _ _' }],
            };
        case 108:
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? '连接她们的故事（15-6｜16-6）'
                                : 'Have their Stories align (15-6 | 16-6)',
                    },
                ],
            };
        case 109:
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? '于???上刻下真名'
                                : 'Inscribe the name upon ???',
                    },
                ],
            };
        case 110:
            return {
                parts: [{ text: '???' }],
                hidden: true,
            };
        case 111:
            return {
                parts: [
                    {
                        text: lang === 'zh' ? '阅读剧情【18-6】' : "Read '18-6'",
                    },
                ],
            };
        case 112:
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? '得到你所渴求的'
                                : 'Obtain that which you seek',
                    },
                ],
            };
        case 113: {
            const dName = diffShort(c.difficulty ?? 2);
            const cnt = safeIntDisplay(c.count, '1');
            const noun = cnt === '1' ? 'song' : 'songs';
            return {
                parts: [
                    {
                        text:
                            lang === 'zh'
                                ? `通关主线剧情第${c.act ?? 1}幕${cnt}首${dName}难度乐曲`
                                : `Clear ${cnt} ${dName} ${noun} from Main Story Act ${c.act ?? 1}`,
                    },
                ],
            };
        }
        default:
            return { parts: [{ text: `Type ${c.type}` }] };
    }
}

interface CondEditorProps {
    cond: UnlockConditionState;
    index: number;
    depth: number;
    cleared: boolean;
    fieldErrors: FieldIssueMap;
    fieldWarnings: FieldIssueMap;
    onChange: (next: UnlockConditionState) => void;
    onRemove: () => void;
}

function ConditionEditor({
    cond,
    index,
    depth,
    cleared,
    fieldErrors,
    fieldWarnings,
    onChange,
    onRemove,
}: CondEditorProps) {
    const [open, setOpen] = useState(true);
    const hasDetails = ![102, 104, 107, 108, 110, 111, 112].includes(cond.type);

    const changeType = (newType: number) => {
        const fresh = createDefaultCondition(newType);
        fresh.uid = cond.uid;
        onChange(fresh);
    };

    const patch = (partial: Partial<UnlockConditionState>) => {
        onChange({ ...cond, ...partial });
    };

    const availableTypes =
        depth > 0 ? UNLOCK_CONDITION_TYPES.filter((t) => t.value !== 4) : UNLOCK_CONDITION_TYPES;
    const p = `cond.${cond.uid}`;
    const diffOptions = DIFFICULTIES.map((d) => ({
        value: d.ratingClass,
        label: `${d.ratingClass} ${d.name}`,
    }));

    return (
        <div className={`arc-cond-card${depth > 0 ? ' is-nested' : ''}`}>
            <div className="arc-cond-card__head">
                <div className="arc-cond-card__type">
                    <PrimerSelectField
                        labelPrefix={
                            <Label variant={depth > 0 ? 'secondary' : 'accent'} size="small">
                                {depth > 0 ? `OR #${index + 1}` : `条件 #${index + 1}`}
                            </Label>
                        }
                        label="类型"
                        fieldKey="type"
                        typeTag="int"
                        value={String(cond.type)}
                        onChange={(v) => changeType(Number(v))}
                        options={availableTypes}
                        error={fieldErrors[`${p}.type`]}
                    />
                </div>
                <div className="arc-cond-card__del">
                    {hasDetails && (
                        <IconButton
                            type="button"
                            size="medium"
                            variant="invisible"
                            icon={open ? ChevronDownIcon : ChevronRightIcon}
                            aria-expanded={open}
                            aria-label={open ? '折叠' : '展开'}
                            onClick={() => setOpen((v) => !v)}
                        />
                    )}
                    <IconButton
                        type="button"
                        size="medium"
                        variant="danger"
                        icon={TrashIcon}
                        aria-label="删除"
                        onClick={onRemove}
                    />
                </div>
            </div>

            {hasDetails && open && (
                <>
                    <div className="arc-fgrid">
                {cond.type === 0 && (
                    <PrimerTextField
                        label="所需残片数量"
                        fieldKey="credit"
                        typeTag="int"
                        required
                        fullWidth
                        value={cond.credit ?? ''}
                        onChange={(v) => patch({ credit: v })}
                        error={fieldErrors[`${p}.credit`]}
                    />
                )}

                {(cond.type === 1 ||
                    cond.type === 2 ||
                    cond.type === 3 ||
                    cond.type === 7 ||
                    cond.type === 8 ||
                    cond.type === 80 ||
                    cond.type === 106) && (
                        <>
                            <PrimerTextField
                                label="曲目 ID"
                                fieldKey="song_id"
                                typeTag="ASCII"
                                required
                                value={cond.song_id ?? ''}
                                onChange={(v) => patch({ song_id: v })}
                                error={fieldErrors[`${p}.song_id`]}
                            />
                            <PrimerSelectField
                                label="难度"
                                fieldKey="song_difficulty"
                                typeTag="int"
                                required
                                value={String(cond.song_difficulty ?? 2)}
                                onChange={(v) => patch({ song_difficulty: Number(v) })}
                                options={diffOptions}
                                error={fieldErrors[`${p}.song_difficulty`]}
                            />
                        </>
                    )}

                {(cond.type === 1 || cond.type === 3 || cond.type === 6 || cond.type === 9) && (
                    <PrimerSelectField
                        label="通关评级"
                        fieldKey="grade"
                        typeTag="int"
                        required
                        value={String(cond.grade ?? 0)}
                        onChange={(v) => patch({ grade: Number(v) })}
                        options={UNLOCK_GRADES}
                        error={fieldErrors[`${p}.grade`]}
                    />
                )}

                {cond.type === 3 && (
                    <PrimerTextField
                        label="累计达成次数"
                        fieldKey="times"
                        typeTag="int"
                        required
                        value={cond.times ?? ''}
                        onChange={(v) => patch({ times: v })}
                        error={fieldErrors[`${p}.times`]}
                    />
                )}

                {cond.type === 5 && (
                    <PrimerTextField
                        label="目标潜力值 × 100"
                        fieldKey="rating"
                        typeTag="int"
                        required
                        fullWidth
                        value={cond.rating ?? ''}
                        onChange={(v) => patch({ rating: v })}
                        error={fieldErrors[`${p}.rating`]}
                    />
                )}

                {cond.type === 6 && (
                    <>
                        <PrimerTextField
                            label="数量"
                            fieldKey="count"
                            typeTag="int"
                            required
                            value={cond.count ?? ''}
                            onChange={(v) => patch({ count: v })}
                            error={fieldErrors[`${p}.count`]}
                        />
                        <PrimerTextField
                            label="谱面等级"
                            fieldKey="rating"
                            typeTag="int"
                            required
                            value={cond.rating ?? ''}
                            onChange={(v) => patch({ rating: v })}
                            error={fieldErrors[`${p}.rating`]}
                        />
                        <div className="arc-fcell arc-fcell--align-check">
                            <PrimerCheckboxField
                                label="等级 +"
                                fieldKey="ratingPlus"
                                checked={Boolean(cond.ratingPlus)}
                                onChange={(v) => patch({ ratingPlus: v })}
                            />
                        </div>
                    </>
                )}

                {cond.type === 8 && (
                    <PrimerSelectField
                        label="要求通关类型 (Lamp)"
                        fieldKey="lamp"
                        typeTag="int"
                        required
                        fullWidth
                        value={String(cond.lamp ?? 2)}
                        onChange={(v) => patch({ lamp: Number(v) })}
                        options={UNLOCK_LAMPS}
                        error={fieldErrors[`${p}.lamp`]}
                        warning={fieldWarnings[`${p}.lamp`]}
                    />
                )}

                {(cond.type === 9 || cond.type === 109 || cond.type === 113) && (
                    <PrimerSelectField
                        label="难度"
                        fieldKey="difficulty"
                        typeTag="int"
                        required
                        value={String(cond.difficulty ?? 2)}
                        onChange={(v) => patch({ difficulty: Number(v) })}
                        options={diffOptions}
                        error={fieldErrors[`${p}.difficulty`]}
                    />
                )}

                {(cond.type === 9 || cond.type === 113 || cond.type === 114 || cond.type === 115) && (
                    <PrimerTextField
                        label="数量"
                        fieldKey="count"
                        typeTag="int"
                        required
                        value={cond.count ?? ''}
                        onChange={(v) => patch({ count: v })}
                        error={fieldErrors[`${p}.count`]}
                    />
                )}

                {cond.type === 113 && (
                    <PrimerSelectField
                        label="主线幕"
                        fieldKey="act"
                        typeTag="int"
                        required
                        value={String(cond.act ?? 1)}
                        onChange={(v) => patch({ act: Number(v) })}
                        options={[
                            { value: 1, label: '1 Act I' },
                            { value: 2, label: '2 Act II' },
                        ]}
                        error={fieldErrors[`${p}.act`]}
                    />
                )}

                {cond.type === 10 && (
                    <>
                        <PrimerTextField
                            label="章节 ID"
                            fieldKey="major"
                            typeTag="int"
                            required
                            value={cond.major ?? ''}
                            onChange={(v) => patch({ major: v })}
                            error={fieldErrors[`${p}.major`]}
                        />
                        <PrimerTextField
                            label="条目 ID"
                            fieldKey="minor"
                            typeTag="int"
                            required
                            value={cond.minor ?? ''}
                            onChange={(v) => patch({ minor: v })}
                            error={fieldErrors[`${p}.minor`]}
                        />
                    </>
                )}

                {cond.type === 101 && (
                    <>
                        <PrimerTextField
                            label="最小增量"
                            fieldKey="min"
                            typeTag="int"
                            required
                            value={cond.min ?? ''}
                            onChange={(v) => patch({ min: v })}
                            error={fieldErrors[`${p}.min`]}
                        />
                        <PrimerTextField
                            label="最大增量"
                            fieldKey="max"
                            typeTag="int"
                            required
                            value={cond.max ?? ''}
                            onChange={(v) => patch({ max: v })}
                            error={fieldErrors[`${p}.max`]}
                        />
                    </>
                )}

                {cond.type === 103 && (
                    <PrimerTextField
                        label="搭档 ID"
                        fieldKey="id"
                        typeTag="int"
                        required
                        fullWidth
                        value={cond.id ?? ''}
                        onChange={(v) => patch({ id: v })}
                        error={fieldErrors[`${p}.id`]}
                    />
                )}

                {cond.type === 105 && (
                    <>
                        <PrimerTextField
                            label="搭档 ID"
                            fieldKey="char_id"
                            typeTag="int"
                            required
                            fullWidth
                            value={cond.char_id ?? ''}
                            onChange={(v) => patch({ char_id: v })}
                            error={fieldErrors[`${p}.char_id`]}
                        />
                        <div className="arc-fcell arc-fcell--full">
                            <div className="arc-check-grid">
                                <PrimerCheckboxField
                                    label="觉醒状态"
                                    fieldKey="awakened"
                                    checked={Boolean(cond.awakened)}
                                    onChange={(v) => patch({ awakened: v })}
                                />
                                <PrimerCheckboxField
                                    label="反转判定"
                                    fieldKey="inverted"
                                    checked={Boolean(cond.inverted)}
                                    onChange={(v) => patch({ inverted: v })}
                                />
                            </div>
                        </div>
                    </>
                )}

                {cond.type === 106 && (
                    <div className="arc-fcell arc-fcell--full">
                        <PrimerCheckboxField
                            label="反转判定"
                            fieldKey="inverted"
                            checked={Boolean(cond.inverted)}
                            onChange={(v) => patch({ inverted: v })}
                        />
                    </div>
                )}

                {cond.type === 109 && (
                    <PrimerTextField
                        label="索引"
                        fieldKey="index"
                        typeTag="int"
                        required
                        value={cond.index ?? ''}
                        onChange={(v) => patch({ index: v })}
                        error={fieldErrors[`${p}.index`]}
                    />
                )}
            </div>

            {cond.type === 4 && (
                <div className="arc-or-branch">
                    <div className="arc-or-branch__head">
                        <span>完成任意条件即可解锁：</span>
                        <Button
                            type="button"
                            size="small"
                            leadingVisual={PlusIcon}
                            onClick={() =>
                                patch({
                                    conditions: [
                                        ...(cond.conditions ?? []),
                                        createDefaultCondition(0),
                                    ],
                                })
                            }
                        >
                            添加
                        </Button>
                    </div>

                    {fieldErrors[`${p}.conditions`] && (
                        <Banner
                            variant="critical"
                            title="缺少子条件"
                            description={fieldErrors[`${p}.conditions`]}
                        />
                    )}

                    <div className="arc-cond-stack">
                        {(cond.conditions ?? []).map((sub, si) => (
                            <ConditionEditor
                                key={sub.uid}
                                cond={sub}
                                index={si}
                                depth={depth + 1}
                                cleared={cleared}
                                fieldErrors={fieldErrors}
                                fieldWarnings={fieldWarnings}
                                onChange={(nextSub) =>
                                    patch({
                                        conditions: (cond.conditions ?? []).map((x) =>
                                            x.uid === sub.uid ? nextSub : x,
                                        ),
                                    })
                                }
                                onRemove={() =>
                                    patch({
                                        conditions: (cond.conditions ?? []).filter(
                                            (x) => x.uid !== sub.uid,
                                        ),
                                    })
                                }
                            />
                        ))}
                    </div>
                </div>
            )}
                </>
            )}
        </div>
    );
}

function UnlocksLivePreview({ state }: { state: UnlockState }) {
    const [lang, setLang] = useState<'en' | 'zh'>('zh');
    const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
    const [showHidden, setShowHidden] = useState(true);

    const toggleCheck = (uid: string) => {
        setCheckedMap((prev) => ({ ...prev, [uid]: !prev[uid] }));
    };

    const renderParts = (parts: PreviewPart[]) =>
        parts.map((p, i) =>
            p.accent ? (
                <span key={i} className="arcunlock-apk-accent">
                    {p.text}
                </span>
            ) : (
                <span key={i}>{p.text}</span>
            ),
        );

    const renderSingleRow = (uid: string, parts: PreviewPart[], hidden?: boolean) => {
        if (hidden && !showHidden) return null;
        const done = Boolean(checkedMap[uid]);
        return (
            <button
                key={uid}
                type="button"
                className={`arcunlock-apk-row${done ? ' is-checked' : ''}${hidden ? ' is-hidden' : ''}`}
                onClick={() => toggleCheck(uid)}
                title="点击切换达成/未达成状态"
            >
                <span className="arcunlock-apk-checkwrap">
                    <img
                        className="arcunlock-apk-checkbox"
                        src={UNLOCK_ASSETS.checkbox}
                        alt=""
                        draggable={false}
                    />
                    {done && (
                        <img
                            className="arcunlock-apk-check"
                            src={UNLOCK_ASSETS.check}
                            alt=""
                            draggable={false}
                        />
                    )}
                </span>
                <span className="arcunlock-apk-text">{renderParts(parts)}</span>
            </button>
        );
    };

    const renderOrGroup = (c: UnlockConditionState) => {
        const subs = (c.conditions ?? [])
            .map((sub) => ({ sub, info: formatConditionPreview(sub, lang, state.songId) }))
            .filter(({ info }) => showHidden || !info.hidden);
        if (subs.length === 0) return null;
        const done = Boolean(checkedMap[c.uid]);
        const [first, ...rest] = subs;
        return (
            <button
                key={c.uid}
                type="button"
                className={`arcunlock-apk-group${done ? ' is-checked' : ''}`}
                onClick={() => toggleCheck(c.uid)}
                title="点击切换达成/未达成状态"
            >
                <span className="arcunlock-apk-row-line">
                    <span className="arcunlock-apk-checkwrap">
                        <img
                            className="arcunlock-apk-checkbox"
                            src={UNLOCK_ASSETS.checkbox}
                            alt=""
                            draggable={false}
                        />
                        {done && (
                            <img
                                className="arcunlock-apk-check"
                                src={UNLOCK_ASSETS.check}
                                alt=""
                                draggable={false}
                            />
                        )}
                    </span>
                    <span className="arcunlock-apk-text">{renderParts(first.info.parts)}</span>
                </span>
                {rest.map(({ sub, info }) => (
                    <span key={sub.uid} className="arcunlock-apk-subline">
                        <img
                            className="arcunlock-apk-or-arrow"
                            src={UNLOCK_ASSETS.orArrow}
                            alt=""
                            draggable={false}
                        />
                        <span className="arcunlock-apk-text">
                            <span className="arcunlock-apk-or-prefix">
                                {lang === 'zh' ? '或 ' : 'OR '}
                            </span>
                            {renderParts(info.parts)}
                        </span>
                    </span>
                ))}
            </button>
        );
    };

    return (
        <PrimerSection
            title="预览"
            collapsible
            defaultOpen
            actions={
                <div className="arc-preview-controls">
                    <PrimerCheckboxField
                        label="显示隐式条件"
                        checked={showHidden}
                        onChange={setShowHidden}
                    />
                    <SegmentedControl
                        aria-label="预览语言切换"
                        size="small"
                        onChange={(idx) => setLang(idx === 0 ? 'zh' : 'en')}
                    >
                        <SegmentedControl.Button selected={lang === 'zh'}>
                            中文
                        </SegmentedControl.Button>
                        <SegmentedControl.Button selected={lang === 'en'}>
                            EN
                        </SegmentedControl.Button>
                    </SegmentedControl>
                </div>
            }
        >
            <div className="arcunlock-apk">
                <div className="arcunlock-apk-band">
                    <div className="arcunlock-apk-title-wrap">
                        <img
                            className="arcunlock-apk-title-shadow"
                            src={UNLOCK_ASSETS.shadow}
                            alt=""
                            draggable={false}
                        />
                        <span className="arcunlock-apk-title">
                            {lang === 'zh' ? '解锁条件' : 'Unlock Conditions'}
                        </span>
                    </div>

                    <div className="arcunlock-apk-list">
                        {state.conditions.length === 0 ? (
                            <div className="arcunlock-apk-empty">
                                {lang === 'zh' ? '暂无解锁条件' : 'No conditions'}
                            </div>
                        ) : (
                            state.conditions.map((c) => {
                                if (c.type === 4) return renderOrGroup(c);
                                const info = formatConditionPreview(c, lang, state.songId);
                                return renderSingleRow(c.uid, info.parts, info.hidden);
                            })
                        )}
                    </div>
                </div>
            </div>
        </PrimerSection>
    );
}

const DEFAULT_UNLOCK_JSON = JSON.stringify(
    buildUnlockJson(createDefaultUnlockState()).obj,
    null,
    2,
);

function isUnlockEmpty(state: UnlockState): boolean {
    return state.songId === '' && state.ratingClass === 2 && state.conditions.length === 0;
}

export default function UnlocksGenerator() {
    const [state, setState, resetState] = usePersistedState<UnlockState>(
        'arcdata:unlocks:v3',
        createEmptyUnlockState,
        normalizeUnlockState,
    );

    const built = useMemo(() => buildUnlockJson(state), [state]);
    const jsonText = useMemo(() => JSON.stringify(built.obj, null, 2), [built.obj]);
    const {
        cleared,
        errors,
        warnings,
        fieldErrors,
        fieldWarnings,
        pendingRequiredCount,
        markCleared,
        resetCleared,
        touch,
    } = useClearedValidation(built, true);

    const addCondition = () => {
        touch('conditions');
        setState((prev) => ({
            ...prev,
            conditions: [...prev.conditions, createDefaultCondition(0)],
        }));
    };

    const diffOptions = DIFFICULTIES.map((d) => ({
        value: d.ratingClass,
        label: `${d.ratingClass} ${d.name}`,
    }));

    return (
        <ResizableSplit
            left={
                <div className="arc-form">
                <PrimerSection title="基本信息" collapsible defaultOpen>
                    <div className="arc-fgrid">
                        <PrimerTextField
                            label="目标曲目 ID"
                            fieldKey="songId"
                            typeTag="ASCII"
                            required
                            value={state.songId}
                            onChange={(v) => {
                                touch('songId');
                                setState((prev) => ({ ...prev, songId: v }));
                            }}
                            error={fieldErrors.songId}
                        />
                        <PrimerSelectField
                            label="目标难度"
                            fieldKey="ratingClass"
                            typeTag="int"
                            required
                            value={String(state.ratingClass)}
                            onChange={(v) =>
                                setState((prev) => ({ ...prev, ratingClass: Number(v) }))
                            }
                            options={diffOptions}
                            error={fieldErrors.ratingClass}
                        />
                    </div>
                </PrimerSection>

                <PrimerSection
                    title="条件"
                    badge={state.conditions.length}
                    collapsible
                    defaultOpen
                    actions={
                        <Button
                            type="button"
                            size="small"
                            variant="default"
                            leadingVisual={PlusIcon}
                            onClick={addCondition}
                        >
                            添加
                        </Button>
                    }
                >
                    {fieldErrors.conditions && (
                        <Banner
                            variant="critical"
                            title="未配置任何条件"
                            description={fieldErrors.conditions}
                        />
                    )}
                    <div className="arc-cond-stack">
                        {state.conditions.length === 0 ? (
                            <div className="primer-blankslate" role="status">
                                <span className="primer-blankslate__icon" aria-hidden="true">
                                    <InboxIcon size={24} />
                                </span>
                                <h4 className="primer-blankslate__heading">暂无解锁条件</h4>
                                <p className="primer-blankslate__desc">
                                    添加至少一条规则以生成有效的 unlocks 配置。
                                </p>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={PlusIcon}
                                    onClick={addCondition}
                                >
                                    添加条件
                                </Button>
                            </div>
                        ) : (
                            state.conditions.map((c, idx) => (
                                <ConditionEditor
                                    key={c.uid}
                                    cond={c}
                                    index={idx}
                                    depth={0}
                                    cleared={cleared}
                                    fieldErrors={fieldErrors}
                                    fieldWarnings={fieldWarnings}
                                    onChange={(next) =>
                                        setState((prev) => ({
                                            ...prev,
                                            conditions: prev.conditions.map((x) =>
                                                x.uid === c.uid ? next : x,
                                            ),
                                        }))
                                    }
                                    onRemove={() =>
                                        setState((prev) => ({
                                            ...prev,
                                            conditions: prev.conditions.filter(
                                                (x) => x.uid !== c.uid,
                                            ),
                                        }))
                                    }
                                />
                            ))
                        )}
                    </div>
                </PrimerSection>
            </div>
            }
            right={
                <JsonPreviewPanel
                title="JSON"
                toolId="arcaea-unlocks"
                jsonText={jsonText}
                fileName={`unlocks_${state.songId.trim() || 'song'}_${state.ratingClass}.json`}
                errors={errors}
                warnings={warnings}
                pendingRequiredCount={pendingRequiredCount}
                needsConfirm={!isUnlockEmpty(state) && jsonText !== DEFAULT_UNLOCK_JSON}
                onRevealValidation={resetCleared}
                importPlaceholder={'{\n  "songId": "saikyostronger",\n  "ratingClass": 2,\n  "conditions": []\n}'}
                topSlot={<UnlocksLivePreview state={state} />}
                onImport={(raw) => {
                    const { state: next, notices } = parseUnlockJson(raw);
                    resetCleared();
                    setState(next);
                    return notices;
                }}
                onReset={() => {
                    resetCleared();
                    setState(createDefaultUnlockState());
                }}
                onClear={() => {
                    markCleared();
                    resetState();
                }}
            />
            }
        />
    );
}
