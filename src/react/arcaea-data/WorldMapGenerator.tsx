import {
    Button,
    ButtonGroup,
    ConfirmationDialog,
    FormControl,
    IconButton,
    Label,
    TextInput,
} from '@primer/react';
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    PlusIcon,
    TrashIcon,
} from '@primer/octicons-react';
import { useEffect, useMemo, useState } from 'react';
import {
    BREACHED_LAWS,
    DIFFICULTIES,
    MAP_CHAPTERS_BEYOND,
    MAP_CHAPTERS_BREACHED,
    MAP_CHAPTERS_NORMAL,
    MAP_CORES,
    MAP_ITEM_TYPES,
    MAP_REQUIRE_TYPES,
    MAP_RESTRICT_TYPES,
    MAP_STEP_TYPES,
} from '../../utils/arcaeaDataPresets';
import {
    buildWorldMapJson,
    createDefaultStep,
    createDefaultWorldMapState,
    createEmptyWorldMapState,
    nextUid,
    normalizeWorldMapState,
    parseWorldMapJson,
    type MapMode,
    type MapRequirementState,
    type MapStepState,
    type WorldMapState,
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

const CHAPTER_OPTIONS = [
    ...MAP_CHAPTERS_NORMAL,
    ...MAP_CHAPTERS_BEYOND,
    ...MAP_CHAPTERS_BREACHED,
];

function inferModeFromChapter(chapter: string): MapMode {
    const n = Number.parseInt(chapter.trim(), 10);
    if (Number.isFinite(n)) {
        if (n >= 2000) return 'breached';
        if (n >= 1000) return 'beyond';
    }
    return 'normal';
}

const DEFAULT_WORLDMAP_JSON = JSON.stringify(
    buildWorldMapJson(createDefaultWorldMapState()).obj,
    null,
    2,
);

function isWorldMapEmpty(state: WorldMapState): boolean {
    const s0 = state.steps[0];
    return (
        state.mapId === '' &&
        state.chapter === '' &&
        state.staminaCost === '' &&
        state.coordinate === '' &&
        state.customBg === '' &&
        !state.isLegacy &&
        !state.isRepeatable &&
        !state.isLocked &&
        !state.isLinkplayAllowed &&
        !state.lephonActive &&
        !state.lephonFinal &&
        state.availableFrom === '' &&
        state.availableTo === '' &&
        state.currPosition === '' &&
        state.currCapture === '' &&
        state.beyondHealth === '' &&
        !state.disableOver &&
        state.newLaw === '' &&
        state.chainInfoId === '' &&
        state.chainInfoIndex === '' &&
        state.requireLocalunlockSongid === '' &&
        state.requireLocalunlockChallengeid === '' &&
        state.affinities.length === 0 &&
        state.requires.length === 0 &&
        state.requiresAny.length === 0 &&
        state.steps.length === 1 &&
        Boolean(s0) &&
        s0.capture === '' &&
        s0.items.length === 0 &&
        s0.stepTypes.length === 0 &&
        s0.restrictType === '' &&
        s0.restrictIds === ''
    );
}

export default function WorldMapGenerator() {
    const [state, setState, resetState] = usePersistedState<WorldMapState>(
        'arcdata:worldmap:v4',
        createEmptyWorldMapState,
        normalizeWorldMapState,
    );
    const [activeStepIdx, setActiveStepIdx] = useState(0);
    const [insertCountInput, setInsertCountInput] = useState('');
    const [insertCaptureInput, setInsertCaptureInput] = useState('');
    const [showDeleteStepConfirm, setShowDeleteStepConfirm] = useState(false);

    useEffect(() => {
        if (activeStepIdx >= state.steps.length) {
            setActiveStepIdx(Math.max(0, state.steps.length - 1));
        }
    }, [state.steps.length, activeStepIdx]);

    const built = useMemo(() => buildWorldMapJson(state), [state]);
    const jsonText = useMemo(() => JSON.stringify(built.obj, null, 2), [built.obj]);
    const {
        errors,
        warnings,
        fieldErrors,
        fieldWarnings,
        pendingRequiredCount,
        markCleared,
        resetCleared,
        touch,
    } = useClearedValidation(built, true);

    const patch = <K extends keyof WorldMapState>(key: K, value: WorldMapState[K]) => {
        touch(String(key));
        setState((prev) => ({ ...prev, [key]: value }));
    };

    const handleChapterChange = (chapter: string) => {
        touch('chapter');
        const mode = inferModeFromChapter(chapter);
        setState((prev) => ({ ...prev, chapter, mode }));
    };

    const maxInsertable = Math.max(0, 200 - state.steps.length);
    const insertCountTrim = insertCountInput.trim();
    const insertCaptureTrim = insertCaptureInput.trim();
    const insertCountNum = /^\d+$/.test(insertCountTrim)
        ? Number.parseInt(insertCountTrim, 10)
        : NaN;
    const insertCountValid =
        Number.isFinite(insertCountNum) && insertCountNum >= 1 && insertCountNum <= maxInsertable;
    const insertCaptureInvalid =
        insertCaptureTrim !== '' &&
        (!/^-?\d+(?:\.\d+)?$/.test(insertCaptureTrim) || Number(insertCaptureTrim) < 0);

    const handleInsertSteps = () => {
        if (!insertCountValid || insertCaptureInvalid) return;
        const insertAt = safeStepIdx + 1;
        setState((prev) => {
            const added: MapStepState[] = [];
            for (let i = 0; i < insertCountNum; i++) {
                added.push({ ...createDefaultStep(0), capture: insertCaptureTrim });
            }
            const next = [
                ...prev.steps.slice(0, insertAt),
                ...added,
                ...prev.steps.slice(insertAt),
            ].map((s, idx) => ({ ...s, position: idx }));
            return { ...prev, steps: next };
        });
        setActiveStepIdx(insertAt);
    };

    const handleDeleteStep = () => {
        if (state.steps.length <= 1) return;
        const nextLen = state.steps.length - 1;
        setState((prev) => ({
            ...prev,
            steps: prev.steps
                .filter((_, idx) => idx !== safeStepIdx)
                .map((s, idx) => ({ ...s, position: idx })),
        }));
        setActiveStepIdx((i) => Math.min(i, nextLen - 1));
    };

    const patchStep = (idx: number, updater: (s: MapStepState) => MapStepState) => {
        setState((prev) => ({
            ...prev,
            steps: prev.steps.map((s, i) => (i === idx ? updater(s) : s)),
        }));
    };

    const isBeyond = state.mode === 'beyond' || state.mode === 'breached';
    const isBreached = state.mode === 'breached';

    const safeStepIdx = Math.min(activeStepIdx, Math.max(0, state.steps.length - 1));
    const activeStep = state.steps[safeStepIdx] ?? createDefaultStep(0);
    const sp = `step.${safeStepIdx}`;

    const stepErrorCount = (idx: number) =>
        errors.filter((e) => e.path.startsWith(`step.${idx}.`)).length;

    const totalStepErrors = state.steps.reduce((acc, _, idx) => acc + stepErrorCount(idx), 0);

    const basicErrorCount = errors.filter(
        (e) =>
            !e.path.startsWith('step.') &&
            e.path !== 'beyondHealth' &&
            !e.path.startsWith('aff.'),
    ).length;

    const renderReqSection = (
        field: 'requires' | 'requiresAny',
        prefix: 'req' | 'reqAny',
        title: string,
        list: MapRequirementState[],
    ) => (
        <div className="arc-subpanel">
            <div className="arc-subpanel__head">
                <div className="arc-sublabel">{title}</div>
                <Button
                    type="button"
                    size="small"
                    leadingVisual={PlusIcon}
                    onClick={() =>
                        patch(field, [
                            ...list,
                            { uid: nextUid(), type: 'pack', id: '', value: '' },
                        ])
                    }
                >
                    添加
                </Button>
            </div>

            {list.length > 0 && (
                <div className="arc-item-stack">
                    {list.map((r, idx) => {
                        const rp = `${prefix}.${r.uid}`;
                        const needsValue =
                            r.type === 'chapter_maps' || r.type === 'chart_unlock';
                        const idLabel =
                            r.type === 'character'
                                ? '搭档 ID'
                                : r.type === 'chapter_maps'
                                  ? '章节 ID'
                                  : r.type === 'chart_unlock'
                                    ? '曲目 ID'
                                    : '目标 ID';
                        const idTypeTag =
                            r.type === 'character' || r.type === 'chapter_maps'
                                ? 'int'
                                : 'ASCII';
                        return (
                            <div key={r.uid} className="arc-item-row">
                                <div
                                    className={
                                        needsValue ? 'arc-fgrid arc-fgrid--3col' : 'arc-fgrid'
                                    }
                                >
                                    <PrimerSelectField
                                        labelPrefix={
                                            <Label
                                                variant={
                                                    field === 'requiresAny'
                                                        ? 'secondary'
                                                        : 'accent'
                                                }
                                                size="small"
                                            >
                                                {field === 'requiresAny'
                                                    ? `OR #${idx + 1}`
                                                    : `条件 #${idx + 1}`}
                                            </Label>
                                        }
                                        label="类型"
                                        fieldKey="type"
                                        value={r.type}
                                        onChange={(v) =>
                                            patch(
                                                field,
                                                list.map((x) =>
                                                    x.uid === r.uid
                                                        ? {
                                                              ...x,
                                                              type: v,
                                                              value:
                                                                  v === 'chart_unlock'
                                                                      ? x.value || '2'
                                                                      : v === 'chapter_maps'
                                                                        ? x.value
                                                                        : '',
                                                          }
                                                        : x,
                                                ),
                                            )
                                        }
                                        options={MAP_REQUIRE_TYPES}
                                        warning={fieldWarnings[`${rp}.type`]}
                                    />
                                    <PrimerTextField
                                        label={idLabel}
                                        fieldKey="id"
                                        typeTag={idTypeTag}
                                        required
                                        value={r.id}
                                        onChange={(v) => {
                                            touch(`${rp}.id`);
                                            patch(
                                                field,
                                                list.map((x) =>
                                                    x.uid === r.uid ? { ...x, id: v } : x,
                                                ),
                                            );
                                        }}
                                        error={fieldErrors[`${rp}.id`]}
                                    />
                                    {r.type === 'chart_unlock' && (
                                        <PrimerSelectField
                                            label="难度"
                                            fieldKey="value"
                                            typeTag="int"
                                            required
                                            value={r.value || '2'}
                                            onChange={(v) =>
                                                patch(
                                                    field,
                                                    list.map((x) =>
                                                        x.uid === r.uid
                                                            ? { ...x, value: v }
                                                            : x,
                                                    ),
                                                )
                                            }
                                            options={DIFFICULTIES.map((d) => ({
                                                value: d.ratingClass,
                                                label: `${d.ratingClass} ${d.name}`,
                                            }))}
                                            error={fieldErrors[`${rp}.value`]}
                                        />
                                    )}
                                    {r.type === 'chapter_maps' && (
                                        <PrimerTextField
                                            label="数量"
                                            fieldKey="value"
                                            typeTag="int"
                                            required
                                            value={r.value}
                                            onChange={(v) => {
                                                touch(`${rp}.value`);
                                                patch(
                                                    field,
                                                    list.map((x) =>
                                                        x.uid === r.uid
                                                            ? { ...x, value: v }
                                                            : x,
                                                    ),
                                                );
                                            }}
                                            error={fieldErrors[`${rp}.value`]}
                                        />
                                    )}
                                </div>
                                <div className="arc-item-row__del">
                                    <IconButton
                                        type="button"
                                        size="medium"
                                        variant="danger"
                                        icon={TrashIcon}
                                        aria-label="删除"
                                        onClick={() =>
                                            patch(
                                                field,
                                                list.filter((x) => x.uid !== r.uid),
                                            )
                                        }
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );

    return (
        <ResizableSplit
            left={
                <div className="arc-form">
                <PrimerSection
                    title="基本信息"
                    errorCount={basicErrorCount}
                    collapsible
                    defaultOpen
                >
                    <div className="arc-fgrid">
                        <PrimerTextField
                            label="地图 ID"
                            fieldKey="map_id"
                            typeTag="ASCII"
                            required
                            value={state.mapId}
                            onChange={(v) => patch('mapId', v)}
                            error={fieldErrors.mapId}
                        />
                        <PrimerSelectField
                            label="章节"
                            fieldKey="chapter"
                            typeTag="int"
                            required
                            value={state.chapter}
                            onChange={handleChapterChange}
                            options={CHAPTER_OPTIONS}
                            emptyOptionLabel="请选择"
                            error={fieldErrors.chapter}
                        />
                        <PrimerTextField
                            label="坐标"
                            fieldKey="coordinate"
                            typeTag="string"
                            required
                            monospace
                            value={state.coordinate}
                            onChange={(v) => patch('coordinate', v)}
                            error={fieldErrors.coordinate}
                        />
                        <PrimerTextField
                            label="体力消耗"
                            fieldKey="stamina_cost"
                            typeTag="int"
                            required
                            value={state.staminaCost}
                            onChange={(v) => patch('staminaCost', v)}
                            error={fieldErrors.staminaCost}
                        />
                        <PrimerTextField
                            label="当前台阶"
                            fieldKey="curr_position"
                            typeTag="int"
                            required
                            value={state.currPosition}
                            onChange={(v) => patch('currPosition', v)}
                            error={fieldErrors.currPosition}
                            warning={fieldWarnings.currPosition}
                        />
                        <PrimerTextField
                            label="当前推进值"
                            fieldKey="curr_capture"
                            typeTag="number"
                            required
                            value={state.currCapture}
                            onChange={(v) => patch('currCapture', v)}
                            error={fieldErrors.currCapture}
                        />
                        
                        <PrimerTextField
                            label="起始时间 (-1 不限)"
                            fieldKey="available_from"
                            typeTag="int"
                            required
                            value={state.availableFrom}
                            onChange={(v) => patch('availableFrom', v)}
                            error={fieldErrors.availableFrom}
                            warning={fieldWarnings.availableFrom}
                        />
                        <PrimerTextField
                            label="截止时间 (-1 不限)"
                            fieldKey="available_to"
                            typeTag="int"
                            required
                            value={state.availableTo}
                            onChange={(v) => patch('availableTo', v)}
                            error={fieldErrors.availableTo}
                            warning={fieldWarnings.availableTo}
                        />
                    </div>

                <div className="arc-divider" />

                    <div className="arc-check-grid">
                        <PrimerCheckboxField
                            label="循环"
                            fieldKey="is_repeatable"
                            checked={state.isRepeatable}
                            onChange={(v) => patch('isRepeatable', v)}
                        />
                        <PrimerCheckboxField
                            label="体力翻倍（旧版）"
                            fieldKey="is_legacy"
                            checked={state.isLegacy}
                            onChange={(v) => patch('isLegacy', v)}
                        />
                        <PrimerCheckboxField
                            label="锁定"
                            fieldKey="is_locked"
                            checked={state.isLocked}
                            onChange={(v) => patch('isLocked', v)}
                        />
                        <PrimerCheckboxField
                            label="Link Play"
                            fieldKey="is_linkplay_allowed"
                            checked={state.isLinkplayAllowed}
                            onChange={(v) => patch('isLinkplayAllowed', v)}
                        />
                        <PrimerCheckboxField
                            label=""
                            fieldKey="lephon_active"
                            checked={state.lephonActive}
                            onChange={(v) => patch('lephonActive', v)}
                        />
                        <PrimerCheckboxField
                            label=""
                            fieldKey="lephon_final"
                            checked={state.lephonFinal}
                            onChange={(v) => patch('lephonFinal', v)}
                        />
                    </div>

             

                    <div className="arc-fgrid">
                        <PrimerTextField
                            label="自定义背景"
                            fieldKey="custom_bg"
                            typeTag="ASCII"
                            fullWidth
                            value={state.customBg}
                            onChange={(v) => patch('customBg', v)}
                            error={fieldErrors.customBg}
                        />

                        <PrimerTextField
                            label="连锁信息 ID"
                            fieldKey="chain_info.id"
                            typeTag="ASCII"
                            value={state.chainInfoId}
                            onChange={(v) => patch('chainInfoId', v)}
                            error={fieldErrors.chainInfoId}
                            warning={fieldWarnings.chainInfoId}
                        />
                        <PrimerTextField
                            label="连锁信息索引"
                            fieldKey="chain_info.index"
                            typeTag="int"
                            value={state.chainInfoIndex}
                            onChange={(v) => patch('chainInfoIndex', v)}
                            error={fieldErrors.chainInfoIndex}
                        />
                        <PrimerTextField
                            label="本地解锁所需曲目 ID"
                            fieldKey="require_localunlock_songid"
                            typeTag="ASCII"
                            value={state.requireLocalunlockSongid}
                            onChange={(v) => patch('requireLocalunlockSongid', v)}
                            error={fieldErrors.requireLocalunlockSongid}
                        />
                        <PrimerTextField
                            label="本地解锁所需挑战 ID"
                            fieldKey="require_localunlock_challengeid"
                            typeTag="ASCII"
                            value={state.requireLocalunlockChallengeid}
                            onChange={(v) => patch('requireLocalunlockChallengeid', v)}
                            error={fieldErrors.requireLocalunlockChallengeid}
                        />
                    </div>

                    <div className="arc-divider" />

                    {renderReqSection('requires', 'req', '条件', state.requires)}
                    {renderReqSection(
                        'requiresAny',
                        'reqAny',
                        '条件 (OR)',
                        state.requiresAny,
                    )}
                </PrimerSection>

                {isBeyond && (
                    <PrimerSection
                        title={isBreached ? 'Breached 配置' : 'Beyond 配置'}
                        collapsible
                        defaultOpen
                    >
                        <div className="arc-fgrid">
                            <PrimerTextField
                                label="Beyond 地图长度"
                                fieldKey="beyond_health"
                                typeTag="int"
                                required
                                value={state.beyondHealth}
                                onChange={(v) => patch('beyondHealth', v)}
                                error={fieldErrors.beyondHealth}
                            />
                            <div className="arc-fcell arc-fcell--align-check">
                                <PrimerCheckboxField
                                    label="禁用溢出"
                                    fieldKey="disable_over"
                                    checked={state.disableOver}
                                    onChange={(v) => patch('disableOver', v)}
                                />
                            </div>
                            {isBreached && (
                                <PrimerSelectField
                                    label="失落章法则"
                                    fieldKey="new_law"
                                    typeTag="enum"
                                    fullWidth
                                    value={state.newLaw}
                                    onChange={(v) => patch('newLaw', v)}
                                    options={BREACHED_LAWS.map((law) => ({
                                        value: law.key,
                                        label: law.key ? `${law.key} ${law.title}` : law.title,
                                    }))}
                                />
                            )}
                        </div>

                        <div className="arc-subpanel">
                            <div className="arc-subpanel__head">
                                <div className="arc-sublabel">
                                    亲和搭档倍率 (character_affinity / affinity_multiplier)
                                </div>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={PlusIcon}
                                    onClick={() =>
                                        patch('affinities', [
                                            ...state.affinities,
                                            {
                                                uid: nextUid(),
                                                characterId: '',
                                                multiplier: '',
                                            },
                                        ])
                                    }
                                >
                                    添加亲和搭档
                                </Button>
                            </div>

                            {state.affinities.length > 0 && (
                                <div className="arc-item-stack">
                                    {state.affinities.map((aff) => (
                                        <div key={aff.uid} className="arc-item-row">
                                            <div className="arc-fgrid">
                                                <PrimerTextField
                                                    label="搭档 ID"
                                                    fieldKey="character_affinity[]"
                                                    typeTag="int"
                                                    required
                                                    value={aff.characterId}
                                                    onChange={(v) =>
                                                        patch(
                                                            'affinities',
                                                            state.affinities.map((x) =>
                                                                x.uid === aff.uid
                                                                    ? { ...x, characterId: v }
                                                                    : x,
                                                            ),
                                                        )
                                                    }
                                                    error={
                                                        fieldErrors[`aff.${aff.uid}.characterId`]
                                                    }
                                                />
                                                <PrimerTextField
                                                    label="亲和倍率"
                                                    fieldKey="affinity_multiplier[]"
                                                    typeTag="number"
                                                    required
                                                    value={aff.multiplier}
                                                    onChange={(v) =>
                                                        patch(
                                                            'affinities',
                                                            state.affinities.map((x) =>
                                                                x.uid === aff.uid
                                                                    ? { ...x, multiplier: v }
                                                                    : x,
                                                            ),
                                                        )
                                                    }
                                                    error={
                                                        fieldErrors[`aff.${aff.uid}.multiplier`]
                                                    }
                                                />
                                            </div>
                                            <div className="arc-item-row__del">
                                                <IconButton
                                                    type="button"
                                                    size="medium"
                                                    variant="danger"
                                                    icon={TrashIcon}
                                                    aria-label="删除"
                                                    onClick={() =>
                                                        patch(
                                                            'affinities',
                                                            state.affinities.filter(
                                                                (x) => x.uid !== aff.uid,
                                                            ),
                                                        )
                                                    }
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </PrimerSection>
                )}

                <PrimerSection
                    title="台阶"
                    badge={state.steps.length}
                    errorCount={totalStepErrors}
                    collapsible
                    defaultOpen
                >
                    <div className="arc-step-strip" role="tablist" aria-label="选择编辑台阶">
                        {state.steps.map((step, idx) => {
                            const selected = idx === safeStepIdx;
                            const hasErr = stepErrorCount(idx) > 0;
                            const hasReward = step.items.length > 0;
                            const hasSpecial =
                                step.stepTypes.length > 0 || Boolean(step.restrictType);
                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    className={`arc-step-pill${selected ? ' is-selected' : ''}${hasReward ? ' has-reward' : ''}`}
                                    onClick={() => setActiveStepIdx(idx)}
                                    title={`Step ${idx} · capture: ${step.capture || '0'}`}
                                >
                                    <span className="arc-step-pill__idx">#{idx}</span>
                                    <span className="arc-step-pill__cap">
                                        {step.capture.trim() || '?'}
                                    </span>
                                    {hasSpecial && !hasErr && (
                                        <span className="arc-step-pill__flag" />
                                    )}
                                    {hasErr && <span className="arc-step-pill__err" />}
                                </button>
                            );
                        })}
                    </div>

                    <div className="arc-step-insert">
                        <FormControl>
                            <FormControl.Label>新增台阶数</FormControl.Label>
                            <TextInput
                                size="small"
                                monospace
                                inputMode="numeric"
                                validationStatus={
                                    insertCountTrim !== '' && !insertCountValid
                                        ? 'error'
                                        : undefined
                                }
                                value={insertCountInput}
                                onChange={(e) => setInsertCountInput(e.target.value)}
                                placeholder="int"
                                style={{ width: '80px' }}
                            />
                        </FormControl>
                        <FormControl>
                            <FormControl.Label>每台阶步数</FormControl.Label>
                            <TextInput
                                size="small"
                                monospace
                                inputMode="decimal"
                                validationStatus={insertCaptureInvalid ? 'error' : undefined}
                                value={insertCaptureInput}
                                onChange={(e) => setInsertCaptureInput(e.target.value)}
                                placeholder="number"
                                style={{ width: '88px' }}
                            />
                        </FormControl>
                        <Button
                            type="button"
                            size="small"
                            leadingVisual={PlusIcon}
                            disabled={!insertCountValid || insertCaptureInvalid}
                            onClick={handleInsertSteps}
                        >
                            在当前台阶后插入
                        </Button>
                    </div>

                    <div className="arc-step-editor" role="tabpanel">
                        <div className="arc-step-editor__bar">
                            <div className="arc-step-editor__title">
                                <Label variant="secondary" size="small">
                                    position = {safeStepIdx}
                                </Label>
                                {safeStepIdx === state.steps.length - 1 && (
                                    <Label variant="accent" size="small">
                                        终点
                                    </Label>
                                )}
                            </div>
                            <div className="arc-step-editor__actions">
                                <ButtonGroup>
                                    <Button
                                        type="button"
                                        size="small"
                                        leadingVisual={ArrowLeftIcon}
                                        disabled={safeStepIdx <= 0}
                                        onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                                    >
                                        上一级
                                    </Button>
                                    <Button
                                        type="button"
                                        size="small"
                                        trailingVisual={ArrowRightIcon}
                                        disabled={safeStepIdx >= state.steps.length - 1}
                                        onClick={() =>
                                            setActiveStepIdx((i) =>
                                                Math.min(state.steps.length - 1, i + 1),
                                            )
                                        }
                                    >
                                        下一级
                                    </Button>
                                </ButtonGroup>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="danger"
                                    leadingVisual={TrashIcon}
                                    disabled={state.steps.length <= 1}
                                    onClick={() => setShowDeleteStepConfirm(true)}
                                >
                                    删除
                                </Button>
                            </div>
                        </div>

                        {showDeleteStepConfirm && (
                            <ConfirmationDialog
                                title={`删除台阶 #${safeStepIdx}？`}
                                confirmButtonContent="删除"
                                cancelButtonContent="取消"
                                confirmButtonType="danger"
                                onClose={(gesture) => {
                                    setShowDeleteStepConfirm(false);
                                    if (gesture === 'confirm') {
                                        handleDeleteStep();
                                    }
                                }}
                            >
                                该台阶的推进值、限制条件与奖励配置将被移除，此操作不可撤销。
                            </ConfirmationDialog>
                        )}

                        <div className="arc-fgrid">
                            <PrimerTextField
                                label="所需推进值"
                                fieldKey="capture"
                                typeTag="number"
                                required
                                value={activeStep.capture}
                                onChange={(v) => {
                                    touch(`${sp}.capture`);
                                    patchStep(safeStepIdx, (s) => ({ ...s, capture: v }));
                                }}
                                error={fieldErrors[`${sp}.capture`]}
                            />
                            <PrimerSelectField
                                label="选曲限制"
                                fieldKey="restrict_type"
                                typeTag="enum"
                                value={activeStep.restrictType}
                                onChange={(v) =>
                                    patchStep(safeStepIdx, (s) => ({ ...s, restrictType: v }))
                                }
                                options={MAP_RESTRICT_TYPES}
                                error={fieldErrors[`${sp}.restrictType`]}
                            />
                            {activeStep.restrictType && (
                                <>
                                    <PrimerTextField
                                        label="限制 ID"
                                        fieldKey="restrict_id / restrict_ids"
                                        typeTag="ASCII"
                                        required
                                        value={activeStep.restrictIds}
                                        onChange={(v) => {
                                            touch(`${sp}.restrictIds`);
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                restrictIds: v,
                                            }));
                                        }}
                                        error={fieldErrors[`${sp}.restrictIds`]}
                                    />
                                    <PrimerSelectField
                                        label="限制难度"
                                        fieldKey="restrict_difficulty"
                                        typeTag="int"
                                        value={String(activeStep.restrictDifficulty)}
                                        onChange={(v) =>
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                restrictDifficulty: Number(v),
                                            }))
                                        }
                                        options={[
                                            { value: -1, label: '-1 不限难度' },
                                            ...DIFFICULTIES.map((d) => ({
                                                value: d.ratingClass,
                                                label: `${d.ratingClass} ${d.name}`,
                                            })),
                                        ]}
                                        error={fieldErrors[`${sp}.restrictDifficulty`]}
                                    />
                                </>
                            )}
                        </div>

                       
                        <div className="arc-check-grid">
                            {MAP_STEP_TYPES.map((st) => {
                                const active = activeStep.stepTypes.includes(st.value);
                                return (
                                    <PrimerCheckboxField
                                        key={st.value}
                                        label={st.label.replace(/^\S+\s+/, '')}
                                        fieldKey={st.value}
                                        checked={active}
                                        onChange={(checked) =>
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                stepTypes: checked
                                                    ? [...s.stepTypes, st.value]
                                                    : s.stepTypes.filter((t) => t !== st.value),
                                            }))
                                        }
                                    />
                                );
                            })}
                        </div>

                        {(activeStep.stepTypes.includes('plusstamina') ||
                            activeStep.stepTypes.includes('speedlimit')) && (
                            <div className="arc-fgrid">
                                {activeStep.stepTypes.includes('plusstamina') && (
                                    <PrimerTextField
                                        label="体力奖励值"
                                        fieldKey="plus_stamina_value"
                                        typeTag="int"
                                        required
                                        value={activeStep.plusStaminaValue}
                                        onChange={(v) => {
                                            touch(`${sp}.plusStaminaValue`);
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                plusStaminaValue: v,
                                            }));
                                        }}
                                        error={fieldErrors[`${sp}.plusStaminaValue`]}
                                    />
                                )}
                                {activeStep.stepTypes.includes('speedlimit') && (
                                    <PrimerTextField
                                        label="流速限制 (×10)"
                                        fieldKey="speed_limit_value"
                                        typeTag="int"
                                        required
                                        value={activeStep.speedLimitValue}
                                        onChange={(v) => {
                                            touch(`${sp}.speedLimitValue`);
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                speedLimitValue: v,
                                            }));
                                        }}
                                        error={fieldErrors[`${sp}.speedLimitValue`]}
                                    />
                                )}
                            </div>
                        )}

                        <div className="arc-subpanel">
                            <div className="arc-subpanel__head">
                                <div className="arc-sublabel">奖励</div>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={PlusIcon}
                                    onClick={() =>
                                        patchStep(safeStepIdx, (s) => ({
                                            ...s,
                                            items: [
                                                ...s.items,
                                                {
                                                    uid: nextUid(),
                                                    type: 'fragment',
                                                    id: '',
                                                    amount: '',
                                                },
                                            ],
                                        }))
                                    }
                                >
                                    添加
                                </Button>
                            </div>

                            {activeStep.items.length > 0 && (
                                <div className="arc-item-stack">
                                    {activeStep.items.map((it) => {
                                        const ip = `${sp}.item.${it.uid}`;
                                        const needsAmount =
                                            it.type === 'fragment' ||
                                            it.type === 'memory' ||
                                            it.type === 'core';
                                        const needsId =
                                            it.type !== 'fragment' && it.type !== 'memory';
                                        return (
                                            <div key={it.uid} className="arc-item-row">
                                                <div
                                                    className={
                                                        needsId && needsAmount
                                                            ? 'arc-fgrid arc-fgrid--3col'
                                                            : 'arc-fgrid'
                                                    }
                                                >
                                                    <PrimerSelectField
                                                        label="奖励"
                                                        fieldKey="type"
                                                        value={it.type}
                                                        onChange={(newType) =>
                                                            patchStep(safeStepIdx, (s) => ({
                                                                ...s,
                                                                items: s.items.map((x) =>
                                                                    x.uid === it.uid
                                                                        ? {
                                                                              ...x,
                                                                              type: newType,
                                                                              id:
                                                                                  newType === 'core'
                                                                                      ? x.id ||
                                                                                        'core_generic'
                                                                                      : newType ===
                                                                                          'fragment' ||
                                                                                        newType ===
                                                                                            'memory'
                                                                                      ? ''
                                                                                      : x.id,
                                                                              amount:
                                                                                  newType ===
                                                                                      'fragment' ||
                                                                                  newType ===
                                                                                      'memory' ||
                                                                                  newType === 'core'
                                                                                      ? x.amount
                                                                                      : '',
                                                                          }
                                                                        : x,
                                                                ),
                                                            }))
                                                        }
                                                        options={MAP_ITEM_TYPES}
                                                        warning={fieldWarnings[`${ip}.type`]}
                                                    />
                                                    {needsId &&
                                                        (it.type === 'core' ? (
                                                            <PrimerSelectField
                                                                label="核心 ID"
                                                                fieldKey="id"
                                                                required
                                                                value={it.id || 'core_generic'}
                                                                onChange={(v) =>
                                                                    patchStep(safeStepIdx, (s) => ({
                                                                        ...s,
                                                                        items: s.items.map((x) =>
                                                                            x.uid === it.uid
                                                                                ? { ...x, id: v }
                                                                                : x,
                                                                        ),
                                                                    }))
                                                                }
                                                                options={MAP_CORES}
                                                                error={fieldErrors[`${ip}.id`]}
                                                            />
                                                        ) : (
                                                            <PrimerTextField
                                                                label={
                                                                    it.type === 'character'
                                                                        ? '搭档 ID'
                                                                        : '目标 ID'
                                                                }
                                                                fieldKey="id"
                                                                typeTag={
                                                                    it.type === 'character'
                                                                        ? 'int'
                                                                        : 'ASCII'
                                                                }
                                                                required
                                                                value={it.id}
                                                                onChange={(v) => {
                                                                    touch(`${ip}.id`);
                                                                    patchStep(safeStepIdx, (s) => ({
                                                                        ...s,
                                                                        items: s.items.map((x) =>
                                                                            x.uid === it.uid
                                                                                ? { ...x, id: v }
                                                                                : x,
                                                                        ),
                                                                    }));
                                                                }}
                                                                error={fieldErrors[`${ip}.id`]}
                                                            />
                                                        ))}
                                                    {needsAmount && (
                                                        <PrimerTextField
                                                            label="数量"
                                                            fieldKey="amount"
                                                            typeTag="int"
                                                            required
                                                            value={it.amount}
                                                            onChange={(v) => {
                                                                touch(`${ip}.amount`);
                                                                patchStep(safeStepIdx, (s) => ({
                                                                    ...s,
                                                                    items: s.items.map((x) =>
                                                                        x.uid === it.uid
                                                                            ? { ...x, amount: v }
                                                                            : x,
                                                                    ),
                                                                }));
                                                            }}
                                                            error={fieldErrors[`${ip}.amount`]}
                                                        />
                                                    )}
                                                </div>
                                                <div className="arc-item-row__del">
                                                    <IconButton
                                                        type="button"
                                                        size="medium"
                                                        variant="danger"
                                                        icon={TrashIcon}
                                                        aria-label="删除"
                                                        onClick={() =>
                                                            patchStep(safeStepIdx, (s) => ({
                                                                ...s,
                                                                items: s.items.filter(
                                                                    (x) => x.uid !== it.uid,
                                                                ),
                                                            }))
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </PrimerSection>
            </div>
            }
            right={
                <JsonPreviewPanel
                    title="JSON"
                    toolId="arcaea-world"
                    jsonText={jsonText}
                    fileName={`map_${state.mapId.trim() || 'world'}.json`}
                    errors={errors}
                    warnings={warnings}
                    pendingRequiredCount={pendingRequiredCount}
                    needsConfirm={!isWorldMapEmpty(state) && jsonText !== DEFAULT_WORLDMAP_JSON}
                    onRevealValidation={resetCleared}
                    importPlaceholder={'{\n  "map_id": "example_map",\n  "chapter": 0,\n  "steps": []\n}'}
                    onImport={(raw) => {
                        const { state: next, notices } = parseWorldMapJson(raw);
                        resetCleared();
                        setState(next);
                        setActiveStepIdx(0);
                        return notices;
                    }}
                    onReset={() => {
                        resetCleared();
                        setState(createDefaultWorldMapState());
                        setActiveStepIdx(0);
                    }}
                    onClear={() => {
                        markCleared();
                        resetState();
                        setActiveStepIdx(0);
                    }}
                />
            }
        />
    );
}
