import {
    Button,
    ButtonGroup,
    FormControl,
    IconButton,
    Label,
    SegmentedControl,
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

const MODES: { id: MapMode; label: string }[] = [
    { id: 'normal', label: '常规地图' },
    { id: 'beyond', label: 'Beyond 地图' },
    { id: 'breached', label: 'Breached 失落章' },
];

export default function WorldMapGenerator() {
    const [state, setState, resetState] = usePersistedState<WorldMapState>(
        'arcdata:worldmap:v2',
        createDefaultWorldMapState,
        normalizeWorldMapState,
    );
    const [stepCountInput, setStepCountInput] = useState('3');
    const [activeStepIdx, setActiveStepIdx] = useState(0);

    useEffect(() => {
        setStepCountInput(String(state.steps.length));
        if (activeStepIdx >= state.steps.length) {
            setActiveStepIdx(Math.max(0, state.steps.length - 1));
        }
    }, [state.steps.length, activeStepIdx]);

    const built = useMemo(() => buildWorldMapJson(state), [state]);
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
    } = useClearedValidation(built);

    const patch = <K extends keyof WorldMapState>(key: K, value: WorldMapState[K]) => {
        touch(String(key));
        setState((prev) => ({ ...prev, [key]: value }));
    };

    const switchMode = (mode: MapMode) => {
        setState((prev) => {
            const chapter =
                mode === 'normal' ? '0' : mode === 'beyond' ? '1001' : '2001';
            return { ...prev, mode, chapter };
        });
    };

    const stepCountInvalid = !/^\d+$/.test(stepCountInput.trim()) ||
        Number(stepCountInput.trim()) < 1 ||
        Number(stepCountInput.trim()) > 200;

    const applyStepCount = () => {
        if (stepCountInvalid) return;
        const target = Math.max(1, Math.min(200, Number.parseInt(stepCountInput.trim(), 10)));
        setStepCountInput(String(target));
        setState((prev) => {
            if (target === prev.steps.length) return prev;
            if (target > prev.steps.length) {
                const extra: MapStepState[] = [];
                for (let i = prev.steps.length; i < target; i++) {
                    extra.push(createDefaultStep(i));
                }
                return { ...prev, steps: [...prev.steps, ...extra] };
            }
            const kept = prev.steps.slice(0, target);
            const removedItems = prev.steps.slice(target).flatMap((s) => s.items);
            if (removedItems.length > 0 && kept.length > 0) {
                const last = kept[kept.length - 1];
                kept[kept.length - 1] = { ...last, items: [...last.items, ...removedItems] };
            }
            return { ...prev, steps: kept };
        });
    };

    const patchStep = (idx: number, updater: (s: MapStepState) => MapStepState) => {
        setState((prev) => ({
            ...prev,
            steps: prev.steps.map((s, i) => (i === idx ? updater(s) : s)),
        }));
    };

    const chapterOptions =
        state.mode === 'normal'
            ? MAP_CHAPTERS_NORMAL
            : state.mode === 'beyond'
              ? MAP_CHAPTERS_BEYOND
              : MAP_CHAPTERS_BREACHED;

    const isBeyond = state.mode === 'beyond' || state.mode === 'breached';
    const isBreached = state.mode === 'breached';

    const safeStepIdx = Math.min(activeStepIdx, Math.max(0, state.steps.length - 1));
    const activeStep = state.steps[safeStepIdx] ?? createDefaultStep(0);
    const sp = `step.${safeStepIdx}`;

    const stepErrorCount = (idx: number) =>
        errors.filter((e) => e.path.startsWith(`step.${idx}.`)).length;

    const totalStepErrors = state.steps.reduce((acc, _, idx) => acc + stepErrorCount(idx), 0);

    const accessErrorCount = errors.filter(
        (e) =>
            e.path === 'availableFrom' ||
            e.path === 'availableTo' ||
            e.path === 'chainInfoId' ||
            e.path === 'chainInfoIndex' ||
            e.path === 'requireLocalunlockSongid' ||
            e.path === 'requireLocalunlockChallengeid' ||
            e.path.startsWith('req.') ||
            e.path.startsWith('reqAny.'),
    ).length;

    const accessConfiguredCount =
        (!state.availableFromDefault ? 1 : 0) +
        (!state.availableToDefault ? 1 : 0) +
        (state.chainInfoId.trim() ? 1 : 0) +
        (state.requireLocalunlockSongid.trim() ? 1 : 0) +
        (state.requireLocalunlockChallengeid.trim() ? 1 : 0) +
        state.requires.length +
        state.requiresAny.length;

    const selectedLawMeta = BREACHED_LAWS.find((l) => l.key === state.newLaw);

    const renderReqSection = (
        field: 'requires' | 'requiresAny',
        prefix: 'req' | 'reqAny',
        title: string,
        subtitle: string,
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
                        return (
                            <div key={r.uid} className="arc-item-row">
                                <div className="arc-fgrid arc-fgrid--3col">
                                    <PrimerSelectField
                                        label={`条件 #${idx + 1} 类型`}
                                        fieldKey="type"
                                        value={r.type}
                                        onChange={(v) =>
                                            patch(
                                                field,
                                                list.map((x) =>
                                                    x.uid === r.uid ? { ...x, type: v } : x,
                                                ),
                                            )
                                        }
                                        options={MAP_REQUIRE_TYPES}
                                        warning={fieldWarnings[`${rp}.type`]}
                                    />
                                    <PrimerTextField
                                        label="目标 ID"
                                        fieldKey="id"
                                        typeTag={r.type === 'character' ? 'int' : 'ASCII'}
                                        required
                                        value={r.id}
                                        onChange={(v) =>
                                            patch(
                                                field,
                                                list.map((x) =>
                                                    x.uid === r.uid ? { ...x, id: v } : x,
                                                ),
                                            )
                                        }
                                        placeholder={
                                            r.type === 'character' ? '搭档编号' : '曲包/曲目 ID'
                                        }
                                        error={fieldErrors[`${rp}.id`]}
                                    />
                                    <PrimerTextField
                                        label="附加数值 (可选)"
                                        fieldKey="value"
                                        typeTag="int"
                                        value={r.value}
                                        onChange={(v) =>
                                            patch(
                                                field,
                                                list.map((x) =>
                                                    x.uid === r.uid ? { ...x, value: v } : x,
                                                ),
                                            )
                                        }
                                        placeholder="留空不输出"
                                        error={fieldErrors[`${rp}.value`]}
                                    />
                                </div>
                                <div className="arc-item-row__del">
                                    <IconButton
                                        type="button"
                                        size="medium"
                                        variant="danger"
                                        icon={TrashIcon}
                                        aria-label="删除前置条件"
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
                    actions={
                        <SegmentedControl
                            aria-label="世界地图模式"
                            size="small"
                            onChange={(idx) => switchMode(MODES[idx].id)}
                        >
                            {MODES.map((m) => (
                                <SegmentedControl.Button
                                    key={m.id}
                                    selected={state.mode === m.id}
                                >
                                    {m.label}
                                </SegmentedControl.Button>
                            ))}
                        </SegmentedControl>
                    }
                >
                    <div className="arc-fgrid">
                        <PrimerTextField
                            label="地图 ID"
                            fieldKey="map_id"
                            typeTag="ASCII"
                            required
                            value={state.mapId}
                            onChange={(v) => patch('mapId', v)}
                            placeholder="例如 byd_lostcivilization"
                            error={fieldErrors.mapId}
                        />
                        <PrimerTextField
                            label="所属章节编号"
                            fieldKey="chapter"
                            typeTag="int"
                            required
                            list="arcdata-map-chapters"
                            value={state.chapter}
                            onChange={(v) => patch('chapter', v)}
                            placeholder="0=活动, 1001=Beyond..."
                            error={fieldErrors.chapter}
                        />
                        <PrimerTextField
                            label="章节排布坐标"
                            fieldKey="coordinate"
                            typeTag="string"
                            required
                            monospace
                            value={state.coordinate}
                            onChange={(v) => patch('coordinate', v)}
                            placeholder="0,0 或 -120,80"
                            error={fieldErrors.coordinate}
                            caption="必须为 x,y 两个整数（英文逗号分隔）"
                        />
                        <PrimerTextField
                            label="单次游玩体力消耗"
                            fieldKey="stamina_cost"
                            typeTag="int"
                            required
                            value={state.staminaCost}
                            onChange={(v) => patch('staminaCost', v)}
                            error={fieldErrors.staminaCost}
                        />
                        <PrimerTextField
                            label="自定义背景"
                            fieldKey="custom_bg"
                            typeTag="ASCII"
                            value={state.customBg}
                            onChange={(v) => patch('customBg', v)}
                            placeholder="留空默认"
                            error={fieldErrors.customBg}
                        />
                        <div className="arc-fcell">
                            <div className="arc-fgrid">
                                <PrimerTextField
                                    label="初始台阶索引"
                                    fieldKey="curr_position"
                                    typeTag="int"
                                    required
                                    value={state.currPosition}
                                    onChange={(v) => patch('currPosition', v)}
                                    error={fieldErrors.currPosition}
                                    warning={fieldWarnings.currPosition}
                                />
                                <PrimerTextField
                                    label="初始推进值"
                                    fieldKey="curr_capture"
                                    typeTag="number"
                                    required
                                    value={state.currCapture}
                                    onChange={(v) => patch('currCapture', v)}
                                    error={fieldErrors.currCapture}
                                />
                            </div>
                        </div>
                    </div>

                    <datalist id="arcdata-map-chapters">
                        {chapterOptions.map((c) => (
                            <option key={c.value} value={String(c.value)}>
                                {c.label}
                            </option>
                        ))}
                    </datalist>

                    <div className="arc-divider" />

                    <div className="arc-check-grid">
                        <PrimerCheckboxField
                            label="无限循环地图"
                            fieldKey="is_repeatable"
                            caption="完成后重置可重复游玩"
                            checked={state.isRepeatable}
                            onChange={(v) => patch('isRepeatable', v)}
                        />
                        <PrimerCheckboxField
                            label="旧版体力翻倍标识"
                            fieldKey="is_legacy"
                            caption="服务器响应保留字段"
                            checked={state.isLegacy}
                            onChange={(v) => patch('isLegacy', v)}
                        />
                        <PrimerCheckboxField
                            label="初始锁定状态"
                            fieldKey="is_locked"
                            caption="玩家未达成前置条件时锁定"
                            checked={state.isLocked}
                            onChange={(v) => patch('isLocked', v)}
                        />
                        <PrimerCheckboxField
                            label="允许 Link Play 推进"
                            fieldKey="is_linkplay_allowed"
                            caption="可在多人联机模式同步推进"
                            checked={state.isLinkplayAllowed}
                            onChange={(v) => patch('isLinkplayAllowed', v)}
                        />
                        <PrimerCheckboxField
                            label="Lephon 激活标志"
                            fieldKey="lephon_active"
                            checked={state.lephonActive}
                            onChange={(v) => patch('lephonActive', v)}
                        />
                        <PrimerCheckboxField
                            label="Lephon 终局标志"
                            fieldKey="lephon_final"
                            checked={state.lephonFinal}
                            onChange={(v) => patch('lephonFinal', v)}
                        />
                    </div>
                </PrimerSection>

                {isBeyond && (
                    <PrimerSection>
                        <div className="arc-fgrid">
                            <PrimerTextField
                                label="Beyond 血量上限"
                                fieldKey="beyond_health"
                                typeTag="int"
                                required
                                value={state.beyondHealth}
                                onChange={(v) => patch('beyondHealth', v)}
                                error={fieldErrors.beyondHealth}
                            />
                            <div className="arc-fcell arc-fcell--align-check">
                                <PrimerCheckboxField
                                    label="禁用越界推进"
                                    fieldKey="disable_over"
                                    caption="单次推进超出当前台阶时不溢出至下一格"
                                    checked={state.disableOver}
                                    onChange={(v) => patch('disableOver', v)}
                                />
                            </div>
                            {isBreached && (
                                <PrimerSelectField
                                    label="失落章特殊法则"
                                    fieldKey="new_law"
                                    typeTag="enum"
                                    fullWidth
                                    value={state.newLaw}
                                    onChange={(v) => patch('newLaw', v)}
                                    options={BREACHED_LAWS.map((law) => ({
                                        value: law.key,
                                        label: law.key ? `${law.key} — ${law.title}` : law.title,
                                    }))}
                                    caption={selectedLawMeta?.desc}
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
                                                    aria-label="删除亲和搭档"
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
                    title="steps"
                    badge={state.steps.length}
                    errorCount={totalStepErrors}
                    actions={
                        <div className="arc-step-resizer">
                            <FormControl>
                                <FormControl.Label visuallyHidden>台阶总格数</FormControl.Label>
                                <TextInput
                                    size="small"
                                    monospace
                                    inputMode="numeric"
                                    validationStatus={stepCountInvalid ? 'error' : undefined}
                                    value={stepCountInput}
                                    onChange={(e) => setStepCountInput(e.target.value)}
                                    aria-label="台阶总格数 (1–200)"
                                    style={{ width: '76px' }}
                                />
                            </FormControl>
                            <Button
                                type="button"
                                size="small"
                                disabled={stepCountInvalid}
                                onClick={applyStepCount}
                            >
                                应用格数
                            </Button>
                        </div>
                    }
                >
                    {stepCountInvalid && (
                        <div className="arc-inline-err">
                            台阶总数必须为 1 至 200 之间的整数 (int)
                        </div>
                    )}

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

                    <div className="arc-step-editor" role="tabpanel">
                        <div className="arc-step-editor__bar">
                            <div className="arc-step-editor__title">
                                <strong>Step {safeStepIdx}</strong>
                                <Label variant="secondary" size="small">
                                    position = {safeStepIdx}
                                </Label>
                                {safeStepIdx === state.steps.length - 1 && (
                                    <Label variant="accent" size="small">
                                        终点格
                                    </Label>
                                )}
                            </div>
                            <ButtonGroup>
                                <Button
                                    type="button"
                                    size="small"
                                    leadingVisual={ArrowLeftIcon}
                                    disabled={safeStepIdx <= 0}
                                    onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                                >
                                    上一格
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
                                    下一格
                                </Button>
                            </ButtonGroup>
                        </div>

                        <div className="arc-fgrid">
                            <PrimerTextField
                                label="所需推进值"
                                fieldKey="capture"
                                typeTag="number"
                                required
                                value={activeStep.capture}
                                onChange={(v) =>
                                    patchStep(safeStepIdx, (s) => ({ ...s, capture: v }))
                                }
                                error={fieldErrors[`${sp}.capture`]}
                                caption="终点台阶通常填 0"
                            />
                            <PrimerSelectField
                                label="选曲限制类型"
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
                                        label="限制目标 ID"
                                        fieldKey="restrict_id / restrict_ids"
                                        typeTag="ASCII"
                                        required
                                        value={activeStep.restrictIds}
                                        onChange={(v) =>
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                restrictIds: v,
                                            }))
                                        }
                                        placeholder="单个填 id1；多个用逗号分隔 id1, id2"
                                        error={fieldErrors[`${sp}.restrictIds`]}
                                    />
                                    <PrimerSelectField
                                        label="限制游玩难度"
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

                        <div className="arc-divider" />
                        <div className="arc-sublabel">台阶特殊机制 (step_type)</div>
                        <div className="arc-check-grid">
                            {MAP_STEP_TYPES.map((st) => {
                                const active = activeStep.stepTypes.includes(st.value);
                                return (
                                    <PrimerCheckboxField
                                        key={st.value}
                                        label={st.label.split(' — ')[1] ?? st.label}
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
                                        label="回复体力数值"
                                        fieldKey="plus_stamina_value"
                                        typeTag="int"
                                        required
                                        value={activeStep.plusStaminaValue}
                                        onChange={(v) =>
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                plusStaminaValue: v,
                                            }))
                                        }
                                        error={fieldErrors[`${sp}.plusStaminaValue`]}
                                    />
                                )}
                                {activeStep.stepTypes.includes('speedlimit') && (
                                    <PrimerTextField
                                        label="最大流速限制 (×10)"
                                        fieldKey="speed_limit_value"
                                        typeTag="int"
                                        required
                                        value={activeStep.speedLimitValue}
                                        onChange={(v) =>
                                            patchStep(safeStepIdx, (s) => ({
                                                ...s,
                                                speedLimitValue: v,
                                            }))
                                        }
                                        error={fieldErrors[`${sp}.speedLimitValue`]}
                                        caption="例如 30 代表限速 ≤ 3.0"
                                    />
                                )}
                            </div>
                        )}

                        <div className="arc-subpanel">
                            <div className="arc-subpanel__head">
                                <div className="arc-sublabel">台阶奖励道具 (items)</div>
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
                                    添加奖励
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
                                                <div className="arc-fgrid arc-fgrid--3col">
                                                    <PrimerSelectField
                                                        label="奖励类型"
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
                                                                                      ? x.amount ||
                                                                                        '1'
                                                                                      : '',
                                                                          }
                                                                        : x,
                                                                ),
                                                            }))
                                                        }
                                                        options={MAP_ITEM_TYPES}
                                                        warning={fieldWarnings[`${ip}.type`]}
                                                    />
                                                    {it.type === 'core' ? (
                                                        <PrimerSelectField
                                                            label="核心类型 ID"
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
                                                            label="奖励目标 ID"
                                                            fieldKey="id"
                                                            typeTag={
                                                                it.type === 'character'
                                                                    ? 'int'
                                                                    : 'ASCII'
                                                            }
                                                            required={needsId}
                                                            value={it.id}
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
                                                            placeholder={
                                                                needsId
                                                                    ? it.type === 'character'
                                                                        ? '搭档整数编号'
                                                                        : '曲目 / 解锁项 ID'
                                                                    : '残片/源点无需填写'
                                                            }
                                                            error={fieldErrors[`${ip}.id`]}
                                                        />
                                                    )}
                                                    <PrimerTextField
                                                        label="数量"
                                                        fieldKey="amount"
                                                        typeTag="int"
                                                        required={needsAmount}
                                                        value={it.amount}
                                                        onChange={(v) =>
                                                            patchStep(safeStepIdx, (s) => ({
                                                                ...s,
                                                                items: s.items.map((x) =>
                                                                    x.uid === it.uid
                                                                        ? { ...x, amount: v }
                                                                        : x,
                                                                ),
                                                            }))
                                                        }
                                                        placeholder={
                                                            needsAmount ? '正整数' : '留空不输出'
                                                        }
                                                        error={fieldErrors[`${ip}.amount`]}
                                                    />
                                                </div>
                                                <div className="arc-item-row__del">
                                                    <IconButton
                                                        type="button"
                                                        size="small"
                                                        variant="danger"
                                                        icon={TrashIcon}
                                                        aria-label="删除台阶奖励"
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

                <PrimerSection
                    title="开放时段、连锁信息与前置条件"
                    badge={accessConfiguredCount > 0 ? `${accessConfiguredCount}` : undefined}
                    errorCount={accessErrorCount}
                    collapsible
                    defaultOpen={false}
                >
                    <div className="arc-fgrid">
                        <div className="arc-fcell">
                            <PrimerCheckboxField
                                label="不限开放起始时间"
                                fieldKey="available_from = -1"
                                checked={state.availableFromDefault}
                                onChange={(v) => patch('availableFromDefault', v)}
                            />
                            {!state.availableFromDefault && (
                                <PrimerTextField
                                    label="开放起始时间戳"
                                    fieldKey="available_from"
                                    typeTag="int"
                                    required
                                    value={state.availableFrom}
                                    onChange={(v) => patch('availableFrom', v)}
                                    placeholder="10位(秒)或13位(毫秒)时间戳"
                                    error={fieldErrors.availableFrom}
                                    warning={fieldWarnings.availableFrom}
                                />
                            )}
                        </div>
                        <div className="arc-fcell">
                            <PrimerCheckboxField
                                label="常驻地图不截止"
                                fieldKey="available_to = -1"
                                checked={state.availableToDefault}
                                onChange={(v) => patch('availableToDefault', v)}
                            />
                            {!state.availableToDefault && (
                                <PrimerTextField
                                    label="开放截止时间戳"
                                    fieldKey="available_to"
                                    typeTag="int"
                                    required
                                    value={state.availableTo}
                                    onChange={(v) => patch('availableTo', v)}
                                    placeholder="10位(秒)或13位(毫秒)时间戳"
                                    error={fieldErrors.availableTo}
                                    warning={fieldWarnings.availableTo}
                                />
                            )}
                        </div>

                        <PrimerTextField
                            label="连锁地图组 ID"
                            fieldKey="chain_info.id"
                            typeTag="ASCII"
                            value={state.chainInfoId}
                            onChange={(v) => patch('chainInfoId', v)}
                            placeholder="留空不输出 chain_info"
                            error={fieldErrors.chainInfoId}
                            warning={fieldWarnings.chainInfoId}
                        />
                        <PrimerTextField
                            label="连锁地图序号"
                            fieldKey="chain_info.index"
                            typeTag="int"
                            value={state.chainInfoIndex}
                            onChange={(v) => patch('chainInfoIndex', v)}
                            error={fieldErrors.chainInfoIndex}
                        />
                        <PrimerTextField
                            label="本地解锁曲目 ID"
                            fieldKey="require_localunlock_songid"
                            typeTag="ASCII"
                            value={state.requireLocalunlockSongid}
                            onChange={(v) => patch('requireLocalunlockSongid', v)}
                            placeholder="可选"
                            error={fieldErrors.requireLocalunlockSongid}
                        />
                        <PrimerTextField
                            label="本地解锁挑战 ID"
                            fieldKey="require_localunlock_challengeid"
                            typeTag="ASCII"
                            value={state.requireLocalunlockChallengeid}
                            onChange={(v) => patch('requireLocalunlockChallengeid', v)}
                            placeholder="可选"
                            error={fieldErrors.requireLocalunlockChallengeid}
                        />
                    </div>

                    {renderReqSection(
                        'requires',
                        'req',
                        '必选前置条件 (requires)',
                        '列表中所有条件均需满足（首项将同步填充旧版 require_type / require_id / require_value）',
                        state.requires,
                    )}
                    {renderReqSection(
                        'requiresAny',
                        'reqAny',
                        '任选前置条件 (requires_any)',
                        '满足列表中任意一项条件即可解锁该地图',
                        state.requiresAny,
                    )}
                </PrimerSection>
            </div>
            }
            right={
                <JsonPreviewPanel
                    title="世界地图单块 JSON"
                    jsonText={jsonText}
                    fileName={`map_${state.mapId.trim() || 'world'}.json`}
                    errors={errors}
                    warnings={warnings}
                    pendingRequiredCount={pendingRequiredCount}
                    onRevealValidation={resetCleared}
                    importPlaceholder={'{\n  "map_id": "example_map",\n  "chapter": 0,\n  "steps": []\n}'}
                    onImport={(raw) => {
                        const { state: next, notices } = parseWorldMapJson(raw);
                        resetCleared();
                        setState(next);
                        setStepCountInput(String(next.steps.length));
                        setActiveStepIdx(0);
                        return notices;
                    }}
                    onReset={() => {
                        resetCleared();
                        resetState();
                        setStepCountInput('3');
                        setActiveStepIdx(0);
                    }}
                    onClear={() => {
                        markCleared();
                        setState(createEmptyWorldMapState());
                        setStepCountInput('1');
                        setActiveStepIdx(0);
                    }}
                />
            }
        />
    );
}
