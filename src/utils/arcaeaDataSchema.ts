/**
 * Arcaea unlocks 与世界地图单块数据模型、严格类型/格式校验、JSON 序列化与导入解析
 * 依据 Arcaea 中文维基《解锁条件格式》《世界地图格式》校对
 */

import {
    MAP_ITEM_TYPES,
    MAP_REQUIRE_TYPES,
    MAP_RESTRICT_TYPES,
    MAP_STEP_TYPES,
    UNLOCK_CONDITION_TYPES,
} from './arcaeaDataPresets';

/* ==================== 通用校验结构与工具 ==================== */

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
    /** 字段定位路径，用于表单项精确挂载内联错误提示 */
    path: string;
    /** 人类可读字段名 */
    label: string;
    severity: ValidationSeverity;
    message: string;
}

export type FieldIssueMap = Record<string, string>;

export interface BuildResult {
    obj: Record<string, unknown>;
    issues: ValidationIssue[];
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
    /** path -> 首条 error 文案 */
    fieldErrors: FieldIssueMap;
    /** path -> 首条 warning 文案（仅在该 path 无 error 时记录） */
    fieldWarnings: FieldIssueMap;
}

export interface ParseResult<T> {
    state: T;
    notices: string[];
}

class IssueCollector {
    issues: ValidationIssue[] = [];

    error(path: string, label: string, message: string): void {
        this.issues.push({ path, label, severity: 'error', message });
    }

    warn(path: string, label: string, message: string): void {
        this.issues.push({ path, label, severity: 'warning', message });
    }

    finalize(obj: Record<string, unknown>): BuildResult {
        const errors: ValidationIssue[] = [];
        const warnings: ValidationIssue[] = [];
        const fieldErrors: FieldIssueMap = {};
        const fieldWarnings: FieldIssueMap = {};

        for (const it of this.issues) {
            if (it.severity === 'error') {
                errors.push(it);
                if (!fieldErrors[it.path]) fieldErrors[it.path] = it.message;
            } else {
                warnings.push(it);
                if (!fieldErrors[it.path] && !fieldWarnings[it.path]) {
                    fieldWarnings[it.path] = it.message;
                }
            }
        }

        return {
            obj,
            issues: this.issues,
            errors,
            warnings,
            fieldErrors,
            fieldWarnings,
        };
    }
}

const INT_RE = /^[+-]?\d+$/;
const FLOAT_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const ASCII_PRINTABLE_RE = /^[\x20-\x7E]*$/;

export function isAscii(str: string): boolean {
    return ASCII_PRINTABLE_RE.test(str);
}

interface IntCheckOptions {
    required?: boolean;
    min?: number;
    max?: number;
    disallow?: number[];
    fallback: number;
    example?: string;
}

function validateInt(
    ic: IssueCollector,
    path: string,
    label: string,
    raw: string,
    opts: IntCheckOptions,
): { value: number; present: boolean; valid: boolean } {
    const trimmed = String(raw ?? '').trim();
    const ex = opts.example ? `，如 ${opts.example}` : '';

    if (trimmed === '') {
        if (opts.required) {
            ic.error(path, label, '必填');
            return { value: opts.fallback, present: false, valid: false };
        }
        return { value: opts.fallback, present: false, valid: true };
    }

    if (!INT_RE.test(trimmed)) {
        if (FLOAT_RE.test(trimmed)) {
            ic.error(path, label, `需填入整数 (int)，不支持小数${ex}`);
        } else {
            ic.error(path, label, `需填入整数 (int)${ex}`);
        }
        return { value: opts.fallback, present: true, valid: false };
    }

    const num = Number(trimmed);
    if (!Number.isSafeInteger(num)) {
        ic.error(path, label, '整数超出安全范围');
        return { value: opts.fallback, present: true, valid: false };
    }

    if (opts.disallow?.includes(num)) {
        ic.error(path, label, `不可为 ${num}`);
        return { value: num, present: true, valid: false };
    }

    if (opts.min !== undefined && opts.max !== undefined && (num < opts.min || num > opts.max)) {
        ic.error(path, label, `需为 ${opts.min} 至 ${opts.max} 的整数`);
        return { value: num, present: true, valid: false };
    }
    if (opts.min !== undefined && num < opts.min) {
        ic.error(path, label, `需为 ≥ ${opts.min} 的整数`);
        return { value: num, present: true, valid: false };
    }
    if (opts.max !== undefined && num > opts.max) {
        ic.error(path, label, `需为 ≤ ${opts.max} 的整数`);
        return { value: num, present: true, valid: false };
    }

    return { value: num, present: true, valid: true };
}

interface NumberCheckOptions {
    required?: boolean;
    min?: number;
    gt?: number;
    fallback: number;
    example?: string;
}

function validateNumber(
    ic: IssueCollector,
    path: string,
    label: string,
    raw: string,
    opts: NumberCheckOptions,
): { value: number; present: boolean; valid: boolean } {
    const trimmed = String(raw ?? '').trim();
    const ex = opts.example ? `，如 ${opts.example}` : '';

    if (trimmed === '') {
        if (opts.required) {
            ic.error(path, label, '必填');
            return { value: opts.fallback, present: false, valid: false };
        }
        return { value: opts.fallback, present: false, valid: true };
    }

    if (!FLOAT_RE.test(trimmed)) {
        ic.error(path, label, `需填入数值 (number)${ex}`);
        return { value: opts.fallback, present: true, valid: false };
    }

    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
        ic.error(path, label, '数值超出有效范围');
        return { value: opts.fallback, present: true, valid: false };
    }

    if (opts.gt !== undefined && !(num > opts.gt)) {
        ic.error(path, label, `需大于 ${opts.gt}`);
        return { value: num, present: true, valid: false };
    }
    if (opts.min !== undefined && num < opts.min) {
        ic.error(path, label, `需 ≥ ${opts.min}`);
        return { value: num, present: true, valid: false };
    }

    return { value: num, present: true, valid: true };
}

function validateAsciiId(
    ic: IssueCollector,
    path: string,
    label: string,
    raw: string,
    opts: { required?: boolean; allowSpaces?: boolean } = {},
): string {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) {
        if (opts.required) ic.error(path, label, '必填');
        return '';
    }
    if (!isAscii(trimmed)) {
        ic.error(path, label, '仅允许 ASCII 字符');
    } else if (!opts.allowSpaces && /\s/.test(trimmed)) {
        ic.error(path, label, '不可包含空白字符');
    }
    return trimmed;
}

function readImportedPrimitive(
    val: unknown,
    expected: 'int' | 'number' | 'string',
    fieldName: string,
    notices: string[],
    fallback = '',
): string {
    if (val === undefined || val === null) return fallback;
    if (expected === 'int') {
        if (typeof val === 'number') {
            if (!Number.isInteger(val)) {
                notices.push(`${fieldName}: 原值为浮点数 ${val}，该字段要求整数 (int)`);
            }
            return String(val);
        }
        if (typeof val === 'string') {
            notices.push(`${fieldName}: JSON 中原为字符串 "${val}"，规范要求整数 (int)`);
            return val;
        }
        notices.push(`${fieldName}: JSON 类型异常 (${typeof val})，规范要求整数 (int)`);
        return JSON.stringify(val);
    }
    if (expected === 'number') {
        if (typeof val === 'number') return String(val);
        if (typeof val === 'string') {
            notices.push(`${fieldName}: JSON 中原为字符串 "${val}"，规范要求数值 (number)`);
            return val;
        }
        notices.push(`${fieldName}: JSON 类型异常 (${typeof val})，规范要求数值 (number)`);
        return JSON.stringify(val);
    }
    if (typeof val === 'string') return val;
    notices.push(`${fieldName}: JSON 中原为 ${typeof val} (${String(val)})，已转为字符串`);
    return String(val);
}

function readImportedBool(
    val: unknown,
    fieldName: string,
    notices: string[],
    fallback = false,
): boolean {
    if (val === undefined || val === null) return fallback;
    if (typeof val === 'boolean') return val;
    notices.push(`${fieldName}: JSON 中原为 ${typeof val} (${JSON.stringify(val)})，规范要求布尔值 (boolean)`);
    if (val === 'true' || val === 1) return true;
    if (val === 'false' || val === 0) return false;
    return Boolean(val);
}

/* ==================== 1. Unlocks 单块 ==================== */

export interface UnlockConditionState {
    uid: string;
    type: number;
    credit?: string;
    song_id?: string;
    song_difficulty?: number;
    grade?: number;
    times?: string;
    rating?: string;
    ratingPlus?: boolean;
    count?: string;
    lamp?: number;
    difficulty?: number;
    major?: string;
    minor?: string;
    min?: string;
    max?: string;
    id?: string;
    char_id?: string;
    awakened?: boolean;
    inverted?: boolean;
    index?: string;
    act?: number;
    conditions?: UnlockConditionState[];
}

export interface UnlockState {
    songId: string;
    ratingClass: number;
    conditions: UnlockConditionState[];
}

let uidSeq = 1;
export function nextUid(): string {
    return `u_${uidSeq++}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createDefaultCondition(type: number, empty = true): UnlockConditionState {
    const uid = nextUid();
    const v = (fallback: string) => (empty ? '' : fallback);
    switch (type) {
        case 0:
            return { uid, type: 0, credit: v('100') };
        case 1:
            return { uid, type: 1, song_id: '', song_difficulty: 2, grade: 0 };
        case 2:
            return { uid, type: 2, song_id: '', song_difficulty: 2 };
        case 3:
            return { uid, type: 3, song_id: '', song_difficulty: 2, grade: 0, times: v('3') };
        case 4:
            return { uid, type: 4, conditions: [createDefaultCondition(0, empty)] };
        case 5:
            return { uid, type: 5, rating: v('1100') };
        case 6:
            return { uid, type: 6, count: v('3'), rating: v('9'), ratingPlus: false, grade: 0 };
        case 7:
            return { uid, type: 7, song_id: '', song_difficulty: 2 };
        case 8:
            return { uid, type: 8, song_id: '', song_difficulty: 2, lamp: 2 };
        case 9:
            return { uid, type: 9, count: v('5'), difficulty: 2, grade: 4 };
        case 10:
            return { uid, type: 10, major: v('1'), minor: v('1') };
        case 80:
            return { uid, type: 80, song_id: '', song_difficulty: 2 };
        case 101:
            return { uid, type: 101, min: v('10'), max: v('30') };
        case 103:
            return { uid, type: 103, id: v('0') };
        case 102:
        case 104:
        case 107:
        case 108:
        case 110:
        case 111:
        case 112:
            return { uid, type };
        case 105:
            return { uid, type: 105, char_id: v('0'), awakened: false, inverted: false };
        case 106:
            return { uid, type: 106, song_id: '', song_difficulty: 2, inverted: false };
        case 109:
            return { uid, type: 109, index: v('0'), difficulty: 2 };
        case 113:
            return { uid, type: 113, act: 1, count: v('5'), difficulty: 2 };
        case 114:
        case 115:
            return { uid, type, count: v('3') };
        default:
            return { uid, type, credit: v('100') };
    }
}

export function createDefaultUnlockState(): UnlockState {
    return {
        songId: 'saikyostronger',
        ratingClass: 2,
        conditions: [
            {
                uid: nextUid(),
                type: 4,
                conditions: [
                    { uid: nextUid(), type: 1, song_id: 'laqryma', song_difficulty: 2, grade: 5 },
                    {
                        uid: nextUid(),
                        type: 3,
                        song_id: 'laqryma',
                        song_difficulty: 2,
                        grade: 4,
                        times: '10',
                    },
                ],
            },
            {
                uid: nextUid(),
                type: 4,
                conditions: [
                    { uid: nextUid(), type: 1, song_id: 'einherjar', song_difficulty: 2, grade: 5 },
                    {
                        uid: nextUid(),
                        type: 3,
                        song_id: 'einherjar',
                        song_difficulty: 2,
                        grade: 4,
                        times: '10',
                    },
                ],
            },
            {
                uid: nextUid(),
                type: 4,
                conditions: [
                    { uid: nextUid(), type: 1, song_id: 'izana', song_difficulty: 2, grade: 4 },
                    {
                        uid: nextUid(),
                        type: 3,
                        song_id: 'izana',
                        song_difficulty: 2,
                        grade: 3,
                        times: '10',
                    },
                ],
            },
            { uid: nextUid(), type: 5, rating: '1100' },
            { uid: nextUid(), type: 0, credit: '1000' },
        ],
    };
}

export function createEmptyUnlockState(): UnlockState {
    return {
        songId: '',
        ratingClass: 2,
        conditions: [],
    };
}

function normalizeConditionItem(raw: unknown): UnlockConditionState {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return createDefaultCondition(0);
    const r = raw as Record<string, unknown>;
    const type = typeof r.type === 'number' ? r.type : 0;
    const base = createDefaultCondition(type);
    if (typeof r.uid === 'string' && r.uid) base.uid = r.uid;
    if (r.credit !== undefined) base.credit = String(r.credit);
    if (r.song_id !== undefined) base.song_id = String(r.song_id);
    if (typeof r.song_difficulty === 'number') base.song_difficulty = r.song_difficulty;
    if (typeof r.grade === 'number') base.grade = r.grade;
    if (r.times !== undefined) base.times = String(r.times);
    if (r.rating !== undefined) base.rating = String(r.rating);
    if (typeof r.ratingPlus === 'boolean') base.ratingPlus = r.ratingPlus;
    if (r.count !== undefined) base.count = String(r.count);
    if (typeof r.lamp === 'number') base.lamp = r.lamp;
    if (typeof r.difficulty === 'number') base.difficulty = r.difficulty;
    if (r.major !== undefined) base.major = String(r.major);
    if (r.minor !== undefined) base.minor = String(r.minor);
    if (r.min !== undefined) base.min = String(r.min);
    if (r.max !== undefined) base.max = String(r.max);
    if (r.id !== undefined) base.id = String(r.id);
    if (r.char_id !== undefined) base.char_id = String(r.char_id);
    if (typeof r.awakened === 'boolean') base.awakened = r.awakened;
    if (typeof r.inverted === 'boolean') base.inverted = r.inverted;
    if (r.index !== undefined) base.index = String(r.index);
    if (typeof r.act === 'number') base.act = r.act;
    if (Array.isArray(r.conditions)) base.conditions = r.conditions.map(normalizeConditionItem);
    return base;
}

export function normalizeUnlockState(raw: unknown, fallback: UnlockState): UnlockState {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;
    const r = raw as Record<string, unknown>;
    return {
        songId: typeof r.songId === 'string' ? r.songId : fallback.songId,
        ratingClass: typeof r.ratingClass === 'number' ? r.ratingClass : fallback.ratingClass,
        conditions: Array.isArray(r.conditions)
            ? r.conditions.map(normalizeConditionItem)
            : fallback.conditions,
    };
}

const VALID_UNLOCK_TYPES = new Set(UNLOCK_CONDITION_TYPES.map((t) => t.value));

function buildAndValidateCondition(
    ic: IssueCollector,
    c: UnlockConditionState,
    labelPrefix: string,
    depth: number,
): Record<string, unknown> {
    const p = `cond.${c.uid}`;
    if (c.type === 102) {
        ic.warn(
            `${p}.type`,
            `${labelPrefix} 类型 (type)`,
            'type 102 通常仅存在于本地解锁存档文件中，不会在 unlocks 文件中直接出现',
        );
    } else if (!VALID_UNLOCK_TYPES.has(c.type)) {
        ic.error(`${p}.type`, `${labelPrefix} 类型 (type)`, `未知的解锁类型 Type ${c.type}`);
    }

    const checkDiff = (val: number | undefined, key: string, name: string): number => {
        const v = val ?? 2;
        if (!Number.isInteger(v) || v < 0 || v > 4) {
            ic.error(`${p}.${key}`, `${labelPrefix} ${name}`, '难度类别必须为 0–4 之间的整数');
        }
        return v;
    };

    const checkGrade = (val: number | undefined): number => {
        const v = val ?? 0;
        if (!Number.isInteger(v) || v < 0 || v > 6) {
            ic.error(`${p}.grade`, `${labelPrefix} 要求评级 (grade)`, 'grade 必须为 0–6 之间的整数');
        }
        return v;
    };

    switch (c.type) {
        case 0: {
            const credit = validateInt(ic, `${p}.credit`, `${labelPrefix} 残片数量 (credit)`, c.credit ?? '', {
                required: true,
                min: 0,
                fallback: 0,
                example: '1000',
            });
            return { type: 0, credit: credit.value };
        }
        case 1: {
            const sid = validateAsciiId(ic, `${p}.song_id`, `${labelPrefix} 曲目 ID (song_id)`, c.song_id ?? '', {
                required: true,
            });
            return {
                type: 1,
                song_id: sid,
                song_difficulty: checkDiff(c.song_difficulty, 'song_difficulty', '难度 (song_difficulty)'),
                grade: checkGrade(c.grade),
            };
        }
        case 2:
        case 7:
        case 80: {
            const sid = validateAsciiId(ic, `${p}.song_id`, `${labelPrefix} 曲目 ID (song_id)`, c.song_id ?? '', {
                required: true,
            });
            return {
                type: c.type,
                song_id: sid,
                song_difficulty: checkDiff(c.song_difficulty, 'song_difficulty', '难度 (song_difficulty)'),
            };
        }
        case 3: {
            const sid = validateAsciiId(ic, `${p}.song_id`, `${labelPrefix} 曲目 ID (song_id)`, c.song_id ?? '', {
                required: true,
            });
            const times = validateInt(ic, `${p}.times`, `${labelPrefix} 累计次数 (times)`, c.times ?? '', {
                required: true,
                min: 1,
                fallback: 1,
                example: '10',
            });
            return {
                type: 3,
                song_id: sid,
                song_difficulty: checkDiff(c.song_difficulty, 'song_difficulty', '难度 (song_difficulty)'),
                grade: checkGrade(c.grade),
                times: times.value,
            };
        }
        case 4: {
            if (depth > 0) {
                ic.error(`${p}.type`, `${labelPrefix} (Type 4)`, 'Type 4 (OR) 条件不支持多层嵌套 Type 4');
            }
            const subs = c.conditions ?? [];
            if (subs.length === 0) {
                ic.error(`${p}.conditions`, `${labelPrefix} 子条件列表`, 'Type 4 至少需要包含 1 条子条件');
            }
            return {
                type: 4,
                conditions: subs.map((sub, idx) =>
                    buildAndValidateCondition(ic, sub, `${labelPrefix} → OR #${idx + 1}`, depth + 1),
                ),
            };
        }
        case 5: {
            const rating = validateInt(
                ic,
                `${p}.rating`,
                `${labelPrefix} 目标潜力值 (rating)`,
                c.rating ?? '',
                {
                    required: true,
                    min: 0,
                    fallback: 0,
                    example: '1100',
                },
            );
            return { type: 5, rating: rating.value };
        }
        case 6: {
            const count = validateInt(ic, `${p}.count`, `${labelPrefix} 通关数量 (count)`, c.count ?? '', {
                required: true,
                min: 1,
                fallback: 1,
            });
            const rating = validateInt(ic, `${p}.rating`, `${labelPrefix} 限定等级 (rating)`, c.rating ?? '', {
                required: true,
                min: 1,
                max: 13,
                fallback: 1,
            });
            const out: Record<string, unknown> = {
                type: 6,
                count: count.value,
                rating: rating.value,
            };
            if (c.ratingPlus) out.ratingPlus = true;
            out.grade = checkGrade(c.grade);
            return out;
        }
        case 8: {
            const sid = validateAsciiId(ic, `${p}.song_id`, `${labelPrefix} 曲目 ID (song_id)`, c.song_id ?? '', {
                required: true,
            });
            const lamp = c.lamp ?? 2;
            if (!Number.isInteger(lamp) || lamp < 0 || lamp > 6) {
                ic.error(`${p}.lamp`, `${labelPrefix} 通关类型 (lamp)`, 'lamp 必须为 0–6 之间的整数');
            } else if (lamp !== 2) {
                ic.warn(
                    `${p}.lamp`,
                    `${labelPrefix} 通关类型 (lamp)`,
                    '受官方客户端缺陷影响，目前仅 lamp=2 (Full Recall) 可正常判定解锁',
                );
            }
            return {
                type: 8,
                song_id: sid,
                song_difficulty: checkDiff(c.song_difficulty, 'song_difficulty', '难度 (song_difficulty)'),
                lamp,
            };
        }
        case 9: {
            const count = validateInt(ic, `${p}.count`, `${labelPrefix} 通关数量 (count)`, c.count ?? '', {
                required: true,
                min: 1,
                fallback: 1,
            });
            return {
                type: 9,
                count: count.value,
                difficulty: checkDiff(c.difficulty, 'difficulty', '难度类别 (difficulty)'),
                grade: checkGrade(c.grade),
            };
        }
        case 10: {
            const major = validateInt(ic, `${p}.major`, `${labelPrefix} 章节 (major)`, c.major ?? '', {
                required: true,
                min: 0,
                fallback: 0,
            });
            const minor = validateInt(ic, `${p}.minor`, `${labelPrefix} 条目序号 (minor)`, c.minor ?? '', {
                required: true,
                min: 0,
                fallback: 0,
            });
            return { type: 10, major: major.value, minor: minor.value };
        }
        case 101: {
            const minRes = validateInt(
                ic,
                `${p}.min`,
                `${labelPrefix} 最小失败进度增量 (min)`,
                c.min ?? '',
                { required: true, min: 0, fallback: 0 },
            );
            const maxRes = validateInt(
                ic,
                `${p}.max`,
                `${labelPrefix} 最大失败进度增量 (max)`,
                c.max ?? '',
                { required: true, min: 0, fallback: 0 },
            );
            if (minRes.valid && maxRes.valid && maxRes.value < minRes.value) {
                ic.error(`${p}.max`, `${labelPrefix} 最大失败进度增量 (max)`, 'max 不能小于 min');
            }
            return { type: 101, min: minRes.value, max: maxRes.value };
        }
        case 103: {
            const idRes = validateInt(ic, `${p}.id`, `${labelPrefix} 搭档 ID (id)`, c.id ?? '', {
                required: true,
                min: 0,
                disallow: [-1],
                fallback: 0,
                example: '0',
            });
            return { type: 103, id: idRes.value };
        }
        case 102:
        case 104:
        case 107:
        case 108:
        case 110:
        case 111:
        case 112:
            return { type: c.type };
        case 105: {
            const cid = validateInt(ic, `${p}.char_id`, `${labelPrefix} 搭档 ID (char_id)`, c.char_id ?? '', {
                required: true,
                min: 0,
                fallback: 0,
            });
            return {
                type: 105,
                char_id: cid.value,
                awakened: Boolean(c.awakened),
                inverted: Boolean(c.inverted),
            };
        }
        case 106: {
            const sid = validateAsciiId(ic, `${p}.song_id`, `${labelPrefix} 绑定曲目 ID (song_id)`, c.song_id ?? '', {
                required: true,
            });
            return {
                type: 106,
                song_id: sid,
                song_difficulty: checkDiff(c.song_difficulty, 'song_difficulty', '绑定难度 (song_difficulty)'),
                inverted: Boolean(c.inverted),
            };
        }
        case 109: {
            const idxRes = validateInt(
                ic,
                `${p}.index`,
                `${labelPrefix} 解谜项目索引 (index)`,
                c.index ?? '',
                { required: true, min: 0, max: 2, fallback: 0 },
            );
            return {
                type: 109,
                index: idxRes.value,
                difficulty: checkDiff(c.difficulty, 'difficulty', '难度类别 (difficulty)'),
            };
        }
        case 113: {
            const act = c.act ?? 1;
            if (act !== 1 && act !== 2) {
                ic.error(`${p}.act`, `${labelPrefix} 主线故事幕 (act)`, 'act 必须为整数 1 或 2');
            }
            const count = validateInt(ic, `${p}.count`, `${labelPrefix} 通关数量 (count)`, c.count ?? '', {
                required: true,
                min: 1,
                fallback: 1,
            });
            return {
                type: 113,
                act,
                count: count.value,
                difficulty: checkDiff(c.difficulty, 'difficulty', '指定难度 (difficulty)'),
            };
        }
        case 114:
        case 115: {
            const count = validateInt(ic, `${p}.count`, `${labelPrefix} 数量 (count)`, c.count ?? '', {
                required: true,
                min: 1,
                fallback: 1,
            });
            return { type: c.type, count: count.value };
        }
        default:
            return { type: c.type };
    }
}

export function buildUnlockJson(state: UnlockState): BuildResult {
    const ic = new IssueCollector();
    const songId = validateAsciiId(ic, 'songId', '目标曲目 ID (songId)', state.songId, {
        required: true,
    });
    if (!Number.isInteger(state.ratingClass) || state.ratingClass < 0 || state.ratingClass > 4) {
        ic.error('ratingClass', '目标难度 (ratingClass)', 'ratingClass 必须为 0–4 之间的整数');
    }
    if (state.conditions.length === 0) {
        ic.error('conditions', '解锁条件列表 (conditions)', '至少需要添加 1 条解锁条件');
    }

    const serializedConditions = state.conditions.map((c, idx) =>
        buildAndValidateCondition(ic, c, `条件 #${idx + 1}`, 0),
    );

    const obj: Record<string, unknown> = {
        songId,
        ratingClass: state.ratingClass,
        conditions: serializedConditions,
    };
    return ic.finalize(obj);
}

function parseConditionFromJson(
    raw: unknown,
    prefix: string,
    notices: string[],
): UnlockConditionState {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        notices.push(`${prefix}: 规范要求条件对象 (object)`);
        return createDefaultCondition(0);
    }
    const r = raw as Record<string, unknown>;
    let type = 0;
    if (typeof r.type === 'number' && Number.isInteger(r.type)) {
        type = r.type;
    } else {
        notices.push(`${prefix}.type: 规范要求整数 (int)，原值为 ${JSON.stringify(r.type)}`);
        const parsedType = Number(r.type);
        type = Number.isInteger(parsedType) ? parsedType : 0;
    }

    const base = createDefaultCondition(type);
    if (r.credit !== undefined) base.credit = readImportedPrimitive(r.credit, 'int', `${prefix}.credit`, notices);
    if (r.song_id !== undefined) base.song_id = readImportedPrimitive(r.song_id, 'string', `${prefix}.song_id`, notices);
    if (r.song_difficulty !== undefined) {
        if (typeof r.song_difficulty === 'number' && Number.isInteger(r.song_difficulty)) {
            base.song_difficulty = r.song_difficulty;
        } else {
            notices.push(`${prefix}.song_difficulty: 规范要求整数 0–4`);
            base.song_difficulty = Number(r.song_difficulty);
        }
    }
    if (r.grade !== undefined) {
        if (typeof r.grade === 'number' && Number.isInteger(r.grade)) {
            base.grade = r.grade;
        } else {
            notices.push(`${prefix}.grade: 规范要求整数 0–6`);
            base.grade = Number(r.grade);
        }
    }
    if (r.times !== undefined) base.times = readImportedPrimitive(r.times, 'int', `${prefix}.times`, notices);
    if (r.rating !== undefined) base.rating = readImportedPrimitive(r.rating, 'int', `${prefix}.rating`, notices);
    if (r.ratingPlus !== undefined) base.ratingPlus = readImportedBool(r.ratingPlus, `${prefix}.ratingPlus`, notices);
    if (r.count !== undefined) base.count = readImportedPrimitive(r.count, 'int', `${prefix}.count`, notices);
    if (r.lamp !== undefined) {
        if (typeof r.lamp === 'number' && Number.isInteger(r.lamp)) {
            base.lamp = r.lamp;
        } else {
            notices.push(`${prefix}.lamp: 规范要求整数 0–6`);
            base.lamp = Number(r.lamp);
        }
    }
    if (r.difficulty !== undefined) {
        if (typeof r.difficulty === 'number' && Number.isInteger(r.difficulty)) {
            base.difficulty = r.difficulty;
        } else {
            notices.push(`${prefix}.difficulty: 规范要求整数 0–4`);
            base.difficulty = Number(r.difficulty);
        }
    }
    if (r.major !== undefined) base.major = readImportedPrimitive(r.major, 'int', `${prefix}.major`, notices);
    if (r.minor !== undefined) base.minor = readImportedPrimitive(r.minor, 'int', `${prefix}.minor`, notices);
    if (r.min !== undefined) base.min = readImportedPrimitive(r.min, 'int', `${prefix}.min`, notices);
    if (r.max !== undefined) base.max = readImportedPrimitive(r.max, 'int', `${prefix}.max`, notices);
    if (r.id !== undefined) base.id = readImportedPrimitive(r.id, 'int', `${prefix}.id`, notices);
    if (r.char_id !== undefined) base.char_id = readImportedPrimitive(r.char_id, 'int', `${prefix}.char_id`, notices);
    if (r.awakened !== undefined) base.awakened = readImportedBool(r.awakened, `${prefix}.awakened`, notices);
    if (r.inverted !== undefined) base.inverted = readImportedBool(r.inverted, `${prefix}.inverted`, notices);
    if (r.index !== undefined) base.index = readImportedPrimitive(r.index, 'int', `${prefix}.index`, notices);
    if (r.act !== undefined) {
        if (typeof r.act === 'number' && Number.isInteger(r.act)) {
            base.act = r.act;
        } else {
            notices.push(`${prefix}.act: 规范要求整数 1 或 2`);
            base.act = Number(r.act);
        }
    }
    if (Array.isArray(r.conditions)) {
        base.conditions = r.conditions.map((sub, i) =>
            parseConditionFromJson(sub, `${prefix}.conditions[${i}]`, notices),
        );
    }
    return base;
}

export function parseUnlockJson(raw: string): ParseResult<UnlockState> {
    const parsed = JSON.parse(raw);
    const src = Array.isArray(parsed?.unlocks)
        ? parsed.unlocks[0]
        : Array.isArray(parsed)
          ? parsed[0]
          : parsed;
    if (!src || typeof src !== 'object' || Array.isArray(src)) {
        throw new Error('未找到有效的解锁条件 JSON 对象');
    }

    const notices: string[] = [];
    const songId = readImportedPrimitive(src.songId, 'string', 'songId', notices, '');
    let ratingClass = 2;
    if (typeof src.ratingClass === 'number' && Number.isInteger(src.ratingClass)) {
        ratingClass = src.ratingClass;
    } else if (src.ratingClass !== undefined) {
        notices.push(`ratingClass: 规范要求整数 0–4，原值为 ${JSON.stringify(src.ratingClass)}`);
        ratingClass = Number(src.ratingClass);
    }

    const conditions = Array.isArray(src.conditions)
        ? src.conditions.map((c: unknown, i: number) =>
              parseConditionFromJson(c, `conditions[${i}]`, notices),
          )
        : [];
    if (src.conditions !== undefined && !Array.isArray(src.conditions)) {
        notices.push('conditions: 规范要求条件数组 (array)');
    }

    return {
        state: { songId, ratingClass, conditions },
        notices,
    };
}

/* ==================== 2. 世界地图单块 ==================== */

export type MapMode = 'normal' | 'beyond' | 'breached';

export interface MapRequirementState {
    uid: string;
    type: string;
    id: string;
    value: string;
}

export interface MapAffinityState {
    uid: string;
    characterId: string;
    multiplier: string;
}

export interface MapStepItemState {
    uid: string;
    type: string;
    id: string;
    amount: string;
}

export interface MapStepState {
    position: number;
    capture: string;
    items: MapStepItemState[];
    stepTypes: string[];
    plusStaminaValue: string;
    speedLimitValue: string;
    restrictType: string;
    restrictIds: string;
    restrictDifficulty: number;
}

export interface WorldMapState {
    mode: MapMode;
    mapId: string;
    chapter: string;
    staminaCost: string;
    coordinate: string;
    customBg: string;
    isLegacy: boolean;
    isRepeatable: boolean;
    isLocked: boolean;
    isLinkplayAllowed: boolean;
    lephonActive: boolean;
    lephonFinal: boolean;
    availableFromDefault: boolean;
    availableFrom: string;
    availableToDefault: boolean;
    availableTo: string;
    currPosition: string;
    currCapture: string;
    beyondHealth: string;
    disableOver: boolean;
    newLaw: string;
    chainInfoId: string;
    chainInfoIndex: string;
    requireLocalunlockSongid: string;
    requireLocalunlockChallengeid: string;
    affinities: MapAffinityState[];
    requires: MapRequirementState[];
    requiresAny: MapRequirementState[];
    steps: MapStepState[];
}

export function createDefaultStep(position: number, empty = true): MapStepState {
    return {
        position,
        capture: empty ? '' : position === 2 ? '0' : '10',
        items: [],
        stepTypes: [],
        plusStaminaValue: empty ? '' : '2',
        speedLimitValue: empty ? '' : '30',
        restrictType: '',
        restrictIds: '',
        restrictDifficulty: -1,
    };
}

export function createDefaultWorldMapState(): WorldMapState {
    const mkStep = (
        position: number,
        capture: string,
        items: MapStepItemState[] = [],
    ): MapStepState => ({
        position,
        capture,
        items,
        stepTypes: [],
        plusStaminaValue: '',
        speedLimitValue: '',
        restrictType: '',
        restrictIds: '',
        restrictDifficulty: -1,
    });

    return {
        mode: 'normal',
        mapId: 'seclusion',
        chapter: '6',
        staminaCost: '2',
        coordinate: '0,-16',
        customBg: '',
        isLegacy: false,
        isRepeatable: false,
        isLocked: true,
        isLinkplayAllowed: false,
        lephonActive: false,
        lephonFinal: false,
        availableFromDefault: true,
        availableFrom: '-1',
        availableToDefault: false,
        availableTo: '9999999999999',
        currPosition: '0',
        currCapture: '0',
        beyondHealth: '100',
        disableOver: false,
        newLaw: '',
        chainInfoId: '',
        chainInfoIndex: '0',
        requireLocalunlockSongid: '',
        requireLocalunlockChallengeid: '',
        affinities: [],
        requires: [{ uid: nextUid(), type: 'pack', id: 'observer', value: '' }],
        requiresAny: [],
        steps: [
            mkStep(0, '10'),
            mkStep(1, '10', [{ uid: nextUid(), type: 'core', id: 'core_generic', amount: '1' }]),
            mkStep(2, '15', [{ uid: nextUid(), type: 'fragment', id: '', amount: '250' }]),
            mkStep(3, '15', [{ uid: nextUid(), type: 'core', id: 'core_generic', amount: '1' }]),
            mkStep(4, '20'),
            mkStep(5, '20'),
            mkStep(6, '0', [{ uid: nextUid(), type: 'world_song', id: 'seclusion', amount: '' }]),
        ],
    };
}

export function createEmptyWorldMapState(): WorldMapState {
    return {
        mode: 'normal',
        mapId: '',
        chapter: '',
        staminaCost: '',
        coordinate: '',
        customBg: '',
        isLegacy: false,
        isRepeatable: false,
        isLocked: false,
        isLinkplayAllowed: false,
        lephonActive: false,
        lephonFinal: false,
        availableFromDefault: true,
        availableFrom: '',
        availableToDefault: true,
        availableTo: '',
        currPosition: '',
        currCapture: '',
        beyondHealth: '',
        disableOver: false,
        newLaw: '',
        chainInfoId: '',
        chainInfoIndex: '',
        requireLocalunlockSongid: '',
        requireLocalunlockChallengeid: '',
        affinities: [],
        requires: [],
        requiresAny: [],
        steps: [createDefaultStep(0)],
    };
}

export function normalizeWorldMapState(raw: unknown, fallback: WorldMapState): WorldMapState {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;
    const r = raw as Record<string, unknown>;
    const merged: WorldMapState = {
        ...fallback,
        ...(r as Partial<WorldMapState>),
        chapter: String(r.chapter ?? fallback.chapter),
        staminaCost: String(r.staminaCost ?? fallback.staminaCost),
        availableFrom: String(r.availableFrom ?? fallback.availableFrom),
        availableTo: String(r.availableTo ?? fallback.availableTo),
        currPosition: String(r.currPosition ?? fallback.currPosition),
        currCapture: String(r.currCapture ?? fallback.currCapture),
        beyondHealth: String(r.beyondHealth ?? fallback.beyondHealth),
        chainInfoIndex: String(r.chainInfoIndex ?? fallback.chainInfoIndex),
    };
    if (Array.isArray(r.affinities)) {
        merged.affinities = (r.affinities as Record<string, unknown>[]).map((a) => ({
            uid: typeof a?.uid === 'string' && a.uid ? a.uid : nextUid(),
            characterId: String(a?.characterId ?? '0'),
            multiplier: String(a?.multiplier ?? '1.5'),
        }));
    }
    if (Array.isArray(r.requires)) {
        merged.requires = (r.requires as Record<string, unknown>[]).map((q) => ({
            uid: typeof q?.uid === 'string' && q.uid ? q.uid : nextUid(),
            type: String(q?.type ?? 'pack'),
            id: String(q?.id ?? ''),
            value: String(q?.value ?? ''),
        }));
    }
    if (Array.isArray(r.requiresAny)) {
        merged.requiresAny = (r.requiresAny as Record<string, unknown>[]).map((q) => ({
            uid: typeof q?.uid === 'string' && q.uid ? q.uid : nextUid(),
            type: String(q?.type ?? 'pack'),
            id: String(q?.id ?? ''),
            value: String(q?.value ?? ''),
        }));
    }
    if (Array.isArray(r.steps) && r.steps.length > 0) {
        merged.steps = (r.steps as Record<string, unknown>[]).map((s, idx) => ({
            position: idx,
            capture: String(s?.capture ?? '10'),
            items: Array.isArray(s?.items)
                ? (s.items as Record<string, unknown>[]).map((it) => ({
                      uid: typeof it?.uid === 'string' && it.uid ? it.uid : nextUid(),
                      type: String(it?.type ?? 'fragment'),
                      id: String(it?.id ?? ''),
                      amount: String(it?.amount ?? ''),
                  }))
                : [],
            stepTypes: Array.isArray(s?.stepTypes) ? (s.stepTypes as unknown[]).map(String) : [],
            plusStaminaValue: String(s?.plusStaminaValue ?? '2'),
            speedLimitValue: String(s?.speedLimitValue ?? '30'),
            restrictType: String(s?.restrictType ?? ''),
            restrictIds: String(s?.restrictIds ?? ''),
            restrictDifficulty:
                typeof s?.restrictDifficulty === 'number' ? s.restrictDifficulty : -1,
        }));
    }
    return merged;
}

const VALID_STEP_TYPES = new Set(MAP_STEP_TYPES.map((t) => t.value));
const VALID_ITEM_TYPES = new Set(MAP_ITEM_TYPES.map((t) => t.value));
const VALID_REQ_TYPES = new Set(MAP_REQUIRE_TYPES.map((t) => t.value));
const VALID_RESTRICT_TYPES = new Set(MAP_RESTRICT_TYPES.map((t) => t.value));

export function buildWorldMapJson(state: WorldMapState): BuildResult {
    const ic = new IssueCollector();
    const mapId = validateAsciiId(ic, 'mapId', '地图 ID (map_id)', state.mapId, { required: true });

    const chapterRes = validateInt(ic, 'chapter', '所属章节 (chapter)', state.chapter, {
        required: true,
        min: 0,
        fallback: 0,
    });

    const coordTrim = state.coordinate.trim();
    if (!coordTrim) {
        ic.error('coordinate', '章节坐标 (coordinate)', '必填');
    } else if (!/^\s*[+-]?\d+\s*,\s*[+-]?\d+\s*$/.test(coordTrim)) {
        ic.error('coordinate', '章节坐标 (coordinate)', '需为 x,y 整数坐标，如 0,0');
    }

    const staminaRes = validateInt(ic, 'staminaCost', '单次体力消耗 (stamina_cost)', state.staminaCost, {
        required: true,
        min: 0,
        fallback: 2,
    });

    const currPosRes = validateInt(ic, 'currPosition', '当前台阶位置 (curr_position)', state.currPosition, {
        required: true,
        min: 0,
        fallback: 0,
    });
    if (currPosRes.valid && state.steps.length > 0 && currPosRes.value >= state.steps.length) {
        ic.warn(
            'currPosition',
            '当前台阶位置 (curr_position)',
            `curr_position (${currPosRes.value}) 超出最大台阶索引 (${state.steps.length - 1})`,
        );
    }

    const currCapRes = validateNumber(ic, 'currCapture', '当前推进值 (curr_capture)', state.currCapture, {
        required: true,
        min: 0,
        fallback: 0,
    });

    const isBeyond = state.mode === 'beyond' || state.mode === 'breached';
    const isBreached = state.mode === 'breached';

    let beyondHealthVal = 0;
    const charAffinityIds: number[] = [];
    const charAffinityMults: number[] = [];

    if (isBeyond) {
        const bhRes = validateInt(ic, 'beyondHealth', 'Beyond 血量上限 (beyond_health)', state.beyondHealth, {
            required: true,
            min: 1,
            fallback: 100,
        });
        beyondHealthVal = bhRes.value;

        for (let i = 0; i < state.affinities.length; i++) {
            const aff = state.affinities[i];
            const cidRes = validateInt(
                ic,
                `aff.${aff.uid}.characterId`,
                `亲和搭档 #${i + 1} ID (character_affinity)`,
                aff.characterId,
                { required: true, min: 0, fallback: 0 },
            );
            const multRes = validateNumber(
                ic,
                `aff.${aff.uid}.multiplier`,
                `亲和搭档 #${i + 1} 倍率 (affinity_multiplier)`,
                aff.multiplier,
                { required: true, gt: 0, fallback: 1 },
            );
            charAffinityIds.push(cidRes.value);
            charAffinityMults.push(multRes.value);
        }
    }

    const checkTimestampField = (raw: string, path: string, label: string): number => {
        const res = validateInt(ic, path, label, raw, {
            required: true,
            min: -1,
            fallback: -1,
            example: '-1',
        });
        if (res.valid && res.value >= 0) {
            const digits = String(res.value).length;
            if (digits !== 10 && digits !== 13) {
                ic.warn(
                    path,
                    label,
                    `当前整数长度为 ${digits} 位，Arcaea 通常使用 10 位(秒)或 13 位(毫秒)时间戳`,
                );
            }
        }
        return res.value;
    };

    const availFrom = checkTimestampField(
        state.availableFrom,
        'availableFrom',
        '起始时间 (available_from)',
    );
    const availTo = checkTimestampField(
        state.availableTo,
        'availableTo',
        '截止时间 (available_to)',
    );

    if (availFrom > 0 && availTo > 0 && availTo < availFrom) {
        ic.error('availableTo', '开放截止时间 (available_to)', '截止时间不能早于开放起始时间');
    }

    const customBg = state.customBg.trim();
    if (customBg && !isAscii(customBg)) {
        ic.error('customBg', '自定义背景 (custom_bg)', '仅允许 ASCII 字符');
    }

    const validateReqList = (
        list: MapRequirementState[],
        prefix: 'req' | 'reqAny',
        groupLabel: string,
    ): Record<string, unknown>[] =>
        list.map((r, idx) => {
            const rp = `${prefix}.${r.uid}`;
            if (!VALID_REQ_TYPES.has(r.type)) {
                ic.warn(`${rp}.type`, `${groupLabel} #${idx + 1} 类型`, `非预设类型 "${r.type}"`);
            }
            const idTrim = validateAsciiId(
                ic,
                `${rp}.id`,
                `${groupLabel} #${idx + 1} 目标 ID`,
                r.id,
                { required: true },
            );
            if (r.type === 'character' && idTrim && !INT_RE.test(idTrim)) {
                ic.error(
                    `${rp}.id`,
                    `${groupLabel} #${idx + 1} 搭档 ID`,
                    `当 type="character" 时，目标 ID 应为搭档整数编号（当前 "${idTrim}"）`,
                );
            }
            const item: Record<string, unknown> = { type: r.type, id: idTrim };
            const needsValue = r.type === 'chapter_maps' || r.type === 'chart_unlock';
            if (needsValue) {
                const valRes = validateInt(
                    ic,
                    `${rp}.value`,
                    `${groupLabel} #${idx + 1} ${r.type === 'chart_unlock' ? '难度 (value)' : '数量 (value)'}`,
                    r.value,
                    r.type === 'chart_unlock'
                        ? { required: true, min: 0, max: 4, fallback: 2 }
                        : { required: true, min: 1, fallback: 1 },
                );
                if (valRes.present) item.value = valRes.value;
            }
            return item;
        });

    const builtRequires = validateReqList(state.requires, 'req', '前置条件 (requires)');
    const builtRequiresAny = validateReqList(state.requiresAny, 'reqAny', '任选条件 (requires_any)');

    const firstReq = state.requires[0];
    const firstReqVal =
        firstReq && firstReq.value.trim() && INT_RE.test(firstReq.value.trim())
            ? Number(firstReq.value.trim())
            : 1;

    const obj: Record<string, unknown> = {
        map_id: mapId,
        is_legacy: state.isLegacy,
        is_beyond: isBeyond,
        is_breached: isBreached,
        beyond_health: isBeyond ? beyondHealthVal : 0,
        character_affinity: isBeyond ? charAffinityIds : [],
        affinity_multiplier: isBeyond ? charAffinityMults : [],
        chapter: chapterRes.value,
        available_from: availFrom,
        available_to: availTo,
        is_repeatable: state.isRepeatable,
        require_id: firstReq ? firstReq.id.trim() : '',
        require_type: firstReq ? firstReq.type : '',
        require_value: firstReqVal,
        coordinate: coordTrim.replace(/\s+/g, ''),
        custom_bg: customBg,
        stamina_cost: staminaRes.value,
        curr_position: currPosRes.value,
        curr_capture: currCapRes.value,
        is_locked: state.isLocked,
        step_count: state.steps.length,
    };

    if (isBeyond) {
        obj.disable_over = state.disableOver;
    }
    if (isBreached && state.newLaw.trim()) {
        obj.new_law = state.newLaw.trim();
    }

    if (state.chainInfoId.trim()) {
        const cid = validateAsciiId(ic, 'chainInfoId', '连锁地图 ID (chain_info.id)', state.chainInfoId);
        const cidx = validateInt(
            ic,
            'chainInfoIndex',
            '连锁地图索引 (chain_info.index)',
            state.chainInfoIndex,
            { required: true, min: 0, fallback: 0 },
        );
        obj.chain_info = { id: cid, index: cidx.value };
    } else if (state.chainInfoIndex.trim() && state.chainInfoIndex.trim() !== '0') {
        validateInt(ic, 'chainInfoIndex', '连锁地图索引 (chain_info.index)', state.chainInfoIndex, {
            required: false,
            min: 0,
            fallback: 0,
        });
        ic.warn('chainInfoId', '连锁地图 ID (chain_info.id)', '已填写 chain_info.index，但 chain_info.id 为空，将不会输出 chain_info');
    }

    if (state.isLinkplayAllowed) obj.is_linkplay_allowed = true;
    if (state.requireLocalunlockSongid.trim()) {
        obj.require_localunlock_songid = validateAsciiId(
            ic,
            'requireLocalunlockSongid',
            '本地解锁曲目 ID (require_localunlock_songid)',
            state.requireLocalunlockSongid,
        );
    }
    if (state.requireLocalunlockChallengeid.trim()) {
        obj.require_localunlock_challengeid = validateAsciiId(
            ic,
            'requireLocalunlockChallengeid',
            '本地解锁挑战 ID (require_localunlock_challengeid)',
            state.requireLocalunlockChallengeid,
        );
    }
    if (state.lephonActive) obj.lephon_active = true;
    if (state.lephonFinal) obj.lephon_final = true;

    if (builtRequires.length > 0) obj.requires = builtRequires;
    if (builtRequiresAny.length > 0) obj.requires_any = builtRequiresAny;

    if (state.steps.length === 0) {
        ic.error('steps', '台阶列表 (steps)', '至少需要 1 个台阶');
    }

    obj.steps = state.steps.map((s, idx) => {
        const sp = `step.${idx}`;
        const sLabel = `Step ${idx}`;
        const capRes = validateNumber(ic, `${sp}.capture`, `${sLabel} 所需推进值 (capture)`, s.capture, {
            required: true,
            min: 0,
            fallback: 0,
        });

        const stepObj: Record<string, unknown> = {
            position: idx,
            capture: capRes.value,
        };

        if (s.items.length > 0) {
            stepObj.items = s.items.map((it, itemIdx) => {
                const ip = `${sp}.item.${it.uid}`;
                const iLabel = `${sLabel} 奖励 #${itemIdx + 1}`;
                if (!VALID_ITEM_TYPES.has(it.type)) {
                    ic.warn(`${ip}.type`, `${iLabel} 类型`, `非标准奖励类型 "${it.type}"`);
                }
                const io: Record<string, unknown> = { type: it.type };
                const needsId =
                    it.type === 'core' ||
                    it.type === 'character' ||
                    it.type === 'world_song' ||
                    it.type === 'world_unlock' ||
                    it.type === 'chart_unlock';

                const rawId = it.type === 'core' ? it.id.trim() || 'core_generic' : it.id.trim();
                if (needsId) {
                    if (!rawId) {
                        ic.error(`${ip}.id`, `${iLabel} 目标 ID`, '必填');
                    } else if (!isAscii(rawId)) {
                        ic.error(`${ip}.id`, `${iLabel} 目标 ID`, '奖励 ID 仅允许 ASCII 字符');
                    } else if (it.type === 'character' && !INT_RE.test(rawId)) {
                        ic.error(
                            `${ip}.id`,
                            `${iLabel} 搭档 ID`,
                            `搭档奖励 ID 需为整数搭档编号（当前 "${rawId}"）`,
                        );
                    }
                    if (rawId) io.id = rawId;
                }

                const needsAmount = it.type === 'fragment' || it.type === 'memory' || it.type === 'core';
                if (needsAmount) {
                    const amtRes = validateInt(ic, `${ip}.amount`, `${iLabel} 数量 (amount)`, it.amount, {
                        required: true,
                        min: 1,
                        fallback: 1,
                    });
                    if (amtRes.present) io.amount = amtRes.value;
                }
                return io;
            });
        }

        if (s.stepTypes.length > 0) {
            for (const st of s.stepTypes) {
                if (!VALID_STEP_TYPES.has(st)) {
                    ic.warn(`${sp}.stepTypes`, `${sLabel} 特殊机制 (step_type)`, `未知机制 "${st}"`);
                }
            }
            stepObj.step_type = [...s.stepTypes];
            if (s.stepTypes.includes('plusstamina')) {
                const psRes = validateInt(
                    ic,
                    `${sp}.plusStaminaValue`,
                    `${sLabel} 体力回复量 (plus_stamina_value)`,
                    s.plusStaminaValue,
                    { required: true, min: 1, fallback: 2 },
                );
                stepObj.plus_stamina_value = psRes.value;
            }
            if (s.stepTypes.includes('speedlimit')) {
                const slRes = validateInt(
                    ic,
                    `${sp}.speedLimitValue`,
                    `${sLabel} 限速数值 (speed_limit_value)`,
                    s.speedLimitValue,
                    { required: true, min: 1, fallback: 30, example: '30' },
                );
                stepObj.speed_limit_value = slRes.value;
            }
        }

        if (s.restrictType) {
            if (!VALID_RESTRICT_TYPES.has(s.restrictType)) {
                ic.error(`${sp}.restrictType`, `${sLabel} 限制类型 (restrict_type)`, `无效限制类型 "${s.restrictType}"`);
            }
            const ids = s.restrictIds
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
            if (ids.length === 0) {
                ic.error(`${sp}.restrictIds`, `${sLabel} 限制目标 ID (restrict_id/ids)`, '必填');
            } else if (ids.some((x) => !isAscii(x) || /\s/.test(x))) {
                ic.error(
                    `${sp}.restrictIds`,
                    `${sLabel} 限制目标 ID (restrict_id/ids)`,
                    '目标 ID 仅允许无空格的 ASCII 字符（多项用英文逗号分隔）',
                );
            }
            stepObj.restrict_type = s.restrictType;
            if (ids.length === 1) {
                stepObj.restrict_id = ids[0];
            } else if (ids.length > 1) {
                stepObj.restrict_ids = ids;
            }
            if (s.restrictDifficulty >= 0) {
                if (!Number.isInteger(s.restrictDifficulty) || s.restrictDifficulty > 4) {
                    ic.error(
                        `${sp}.restrictDifficulty`,
                        `${sLabel} 限制难度 (restrict_difficulty)`,
                        '限制难度必须为 -1 或 0–4 的整数',
                    );
                }
                stepObj.restrict_difficulty = s.restrictDifficulty;
            }
        }
        return stepObj;
    });

    return ic.finalize(obj);
}

export function parseWorldMapJson(raw: string): ParseResult<WorldMapState> {
    const parsed = JSON.parse(raw);
    const src = Array.isArray(parsed?.maps)
        ? parsed.maps[0]
        : Array.isArray(parsed)
          ? parsed[0]
          : parsed;
    if (!src || typeof src !== 'object' || Array.isArray(src)) {
        throw new Error('未找到有效的世界地图 JSON 对象');
    }

    const notices: string[] = [];
    const base = createDefaultWorldMapState();
    const isBreached = readImportedBool(src.is_breached, 'is_breached', notices);
    const isBeyond = readImportedBool(src.is_beyond, 'is_beyond', notices);
    base.mode = isBreached ? 'breached' : isBeyond ? 'beyond' : 'normal';

    base.mapId = readImportedPrimitive(src.map_id, 'string', 'map_id', notices, '');
    base.chapter = readImportedPrimitive(src.chapter, 'int', 'chapter', notices, '0');
    base.staminaCost = readImportedPrimitive(src.stamina_cost, 'int', 'stamina_cost', notices, '2');
    base.coordinate = readImportedPrimitive(src.coordinate, 'string', 'coordinate', notices, '0,0');
    base.customBg = readImportedPrimitive(src.custom_bg, 'string', 'custom_bg', notices, '');

    base.isLegacy = readImportedBool(src.is_legacy, 'is_legacy', notices);
    base.isRepeatable = readImportedBool(src.is_repeatable, 'is_repeatable', notices);
    base.isLocked = readImportedBool(src.is_locked, 'is_locked', notices);
    base.isLinkplayAllowed = readImportedBool(src.is_linkplay_allowed, 'is_linkplay_allowed', notices);
    base.lephonActive = readImportedBool(src.lephon_active, 'lephon_active', notices);
    base.lephonFinal = readImportedBool(src.lephon_final, 'lephon_final', notices);

    if (src.available_from !== undefined && src.available_from !== -1) {
        base.availableFromDefault = false;
        base.availableFrom = readImportedPrimitive(
            src.available_from,
            'int',
            'available_from',
            notices,
            '-1',
        );
    }
    if (
        src.available_to !== undefined &&
        src.available_to !== -1 &&
        src.available_to !== 9999999999999
    ) {
        base.availableToDefault = false;
        base.availableTo = readImportedPrimitive(
            src.available_to,
            'int',
            'available_to',
            notices,
            '-1',
        );
    }

    base.currPosition = readImportedPrimitive(src.curr_position, 'int', 'curr_position', notices, '0');
    base.currCapture = readImportedPrimitive(src.curr_capture, 'number', 'curr_capture', notices, '0');
    base.beyondHealth = readImportedPrimitive(src.beyond_health, 'int', 'beyond_health', notices, '100');
    base.disableOver = readImportedBool(src.disable_over, 'disable_over', notices);
    base.newLaw = readImportedPrimitive(src.new_law, 'string', 'new_law', notices, '');

    if (src.chain_info && typeof src.chain_info === 'object' && !Array.isArray(src.chain_info)) {
        base.chainInfoId = readImportedPrimitive(
            src.chain_info.id,
            'string',
            'chain_info.id',
            notices,
            '',
        );
        base.chainInfoIndex = readImportedPrimitive(
            src.chain_info.index,
            'int',
            'chain_info.index',
            notices,
            '0',
        );
    }

    base.requireLocalunlockSongid = readImportedPrimitive(
        src.require_localunlock_songid,
        'string',
        'require_localunlock_songid',
        notices,
        '',
    );
    base.requireLocalunlockChallengeid = readImportedPrimitive(
        src.require_localunlock_challengeid,
        'string',
        'require_localunlock_challengeid',
        notices,
        '',
    );

    if (Array.isArray(src.character_affinity)) {
        const mults = Array.isArray(src.affinity_multiplier) ? src.affinity_multiplier : [];
        if (
            Array.isArray(src.affinity_multiplier) &&
            src.affinity_multiplier.length !== src.character_affinity.length
        ) {
            notices.push(
                `affinity_multiplier 长度 (${src.affinity_multiplier.length}) 与 character_affinity 长度 (${src.character_affinity.length}) 不一致`,
            );
        }
        base.affinities = src.character_affinity.map((cid: unknown, idx: number) => ({
            uid: nextUid(),
            characterId: readImportedPrimitive(
                cid,
                'int',
                `character_affinity[${idx}]`,
                notices,
                '0',
            ),
            multiplier:
                mults[idx] !== undefined
                    ? readImportedPrimitive(
                          mults[idx],
                          'number',
                          `affinity_multiplier[${idx}]`,
                          notices,
                          '1',
                      )
                    : '1',
        }));
    }

    const mapReqs = (arr: unknown, prefix: string): MapRequirementState[] =>
        Array.isArray(arr)
            ? arr.map((r: Record<string, unknown>, i: number) => ({
                  uid: nextUid(),
                  type: readImportedPrimitive(r?.type, 'string', `${prefix}[${i}].type`, notices, 'pack'),
                  id: readImportedPrimitive(r?.id, 'string', `${prefix}[${i}].id`, notices, ''),
                  value:
                      r?.value !== undefined
                          ? readImportedPrimitive(r.value, 'int', `${prefix}[${i}].value`, notices, '')
                          : '',
              }))
            : [];
    base.requires = mapReqs(src.requires, 'requires');
    base.requiresAny = mapReqs(src.requires_any, 'requires_any');

    if (
        base.requires.length === 0 &&
        typeof src.require_type === 'string' &&
        src.require_type.trim()
    ) {
        const legacyId = Array.isArray(src.require_id)
            ? src.require_id.map(String).join(',')
            : String(src.require_id ?? '');
        base.requires = [
            {
                uid: nextUid(),
                type: src.require_type.trim(),
                id: legacyId,
                value:
                    src.require_value !== undefined && src.require_value !== 1
                        ? String(src.require_value)
                        : '',
            },
        ];
    }

    if (Array.isArray(src.steps)) {
        base.steps = src.steps.map((s: Record<string, unknown>, idx: number) => {
            const restrictIdsList = Array.isArray(s.restrict_ids)
                ? (s.restrict_ids as unknown[]).map(String)
                : s.restrict_id !== undefined && String(s.restrict_id) !== ''
                  ? [readImportedPrimitive(s.restrict_id, 'string', `steps[${idx}].restrict_id`, notices)]
                  : [];

            let restrictDiff = -1;
            if (s.restrict_difficulty !== undefined) {
                if (typeof s.restrict_difficulty === 'number' && Number.isInteger(s.restrict_difficulty)) {
                    restrictDiff = s.restrict_difficulty;
                } else {
                    notices.push(`steps[${idx}].restrict_difficulty: 规范要求整数 -1 或 0–4`);
                    restrictDiff = Number(s.restrict_difficulty);
                }
            }

            return {
                position: typeof s.position === 'number' ? s.position : idx,
                capture: readImportedPrimitive(s.capture, 'number', `steps[${idx}].capture`, notices, '0'),
                items: Array.isArray(s.items)
                    ? (s.items as Record<string, unknown>[]).map((it, j) => ({
                          uid: nextUid(),
                          type: readImportedPrimitive(
                              it?.type,
                              'string',
                              `steps[${idx}].items[${j}].type`,
                              notices,
                              'fragment',
                          ),
                          id: readImportedPrimitive(
                              it?.id,
                              'string',
                              `steps[${idx}].items[${j}].id`,
                              notices,
                              '',
                          ),
                          amount:
                              it?.amount !== undefined
                                  ? readImportedPrimitive(
                                        it.amount,
                                        'int',
                                        `steps[${idx}].items[${j}].amount`,
                                        notices,
                                        '',
                                    )
                                  : '',
                      }))
                    : [],
                stepTypes: Array.isArray(s.step_type) ? (s.step_type as unknown[]).map(String) : [],
                plusStaminaValue: readImportedPrimitive(
                    s.plus_stamina_value,
                    'int',
                    `steps[${idx}].plus_stamina_value`,
                    notices,
                    '2',
                ),
                speedLimitValue: readImportedPrimitive(
                    s.speed_limit_value,
                    'int',
                    `steps[${idx}].speed_limit_value`,
                    notices,
                    '30',
                ),
                restrictType: readImportedPrimitive(
                    s.restrict_type,
                    'string',
                    `steps[${idx}].restrict_type`,
                    notices,
                    '',
                ),
                restrictIds: restrictIdsList.join(', '),
                restrictDifficulty: restrictDiff,
            };
        });
    }

    return { state: base, notices };
}
