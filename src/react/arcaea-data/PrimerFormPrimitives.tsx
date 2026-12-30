import {
    Checkbox,
    CounterLabel,
    FormControl,
    Label,
    Select,
    TextInput,
} from '@primer/react';
import { AlertIcon, ChevronDownIcon, ChevronRightIcon } from '@primer/octicons-react';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { BuildResult, FieldIssueMap, ValidationIssue } from '../../utils/arcaeaDataSchema';

/* ==================== Post-Clear Quiet Validation Hook ==================== */

export function useClearedValidation(built: BuildResult) {
    const [cleared, setCleared] = useState(false);
    const [touched, setTouched] = useState<Set<string>>(() => new Set());

    const markCleared = useCallback(() => {
        setCleared(true);
        setTouched(new Set());
    }, []);

    const resetCleared = useCallback(() => {
        setCleared(false);
        setTouched(new Set());
    }, []);

    const touch = useCallback((path: string) => {
        setTouched((prev) => {
            if (prev.has(path)) return prev;
            const next = new Set(prev);
            next.add(path);
            return next;
        });
    }, []);

    const shouldShowIssue = useCallback(
        (it: ValidationIssue) => {
            if (!cleared) return true;
            if (it.severity !== 'error') return true;
            if (it.message !== '必填' && it.path !== 'conditions') {
                return true;
            }
            return touched.has(it.path);
        },
        [cleared, touched],
    );

    const errors = useMemo(
        () => built.errors.filter(shouldShowIssue),
        [built.errors, shouldShowIssue],
    );

    const fieldErrors = useMemo(() => {
        const map: FieldIssueMap = {};
        for (const e of errors) {
            if (!map[e.path]) map[e.path] = e.message;
        }
        return map;
    }, [errors]);

    return {
        cleared,
        markCleared,
        resetCleared,
        touch,
        errors,
        fieldErrors,
        warnings: built.warnings,
        fieldWarnings: built.fieldWarnings,
        pendingRequiredCount: Math.max(0, built.errors.length - errors.length),
    };
}

/* ==================== Primer Box Section ==================== */

interface PrimerSectionProps {
    title?: string;
    badge?: number | string;
    errorCount?: number;
    actions?: React.ReactNode;
    collapsible?: boolean;
    defaultOpen?: boolean;
    children: React.ReactNode;
}

export function PrimerSection({
    title,
    badge,
    errorCount = 0,
    actions,
    collapsible = false,
    defaultOpen = true,
    children,
}: PrimerSectionProps) {
    const [open, setOpen] = useState(defaultOpen);
    const isExpanded = !collapsible || open || errorCount > 0;
    const showHeader = Boolean(
        collapsible ||
            title ||
            actions ||
            (badge !== undefined && badge !== 0 && badge !== '') ||
            errorCount > 0,
    );

    return (
        <section className="arc-pbox">
            {showHeader && (
                <div className={`arc-pbox__header${!isExpanded ? ' is-collapsed' : ''}`}>
                    <div className="arc-pbox__heading-group">
                        {collapsible ? (
                            <button
                                type="button"
                                className="arc-pbox__toggle"
                                onClick={() => setOpen((v) => !v)}
                                aria-expanded={isExpanded}
                            >
                                {isExpanded ? (
                                    <ChevronDownIcon size={16} />
                                ) : (
                                    <ChevronRightIcon size={16} />
                                )}
                                {title && <span className="arc-pbox__title">{title}</span>}
                            </button>
                        ) : (
                            title && <h3 className="arc-pbox__title">{title}</h3>
                        )}
                        {badge !== undefined && badge !== 0 && badge !== '' && (
                            <CounterLabel>{badge}</CounterLabel>
                        )}
                        {errorCount > 0 && (
                            <Label variant="danger" size="small">
                                {errorCount} 项错误
                            </Label>
                        )}
                    </div>
                    {actions && <div className="arc-pbox__actions">{actions}</div>}
                </div>
            )}
            {isExpanded && <div className="arc-pbox__body">{children}</div>}
        </section>
    );
}

/* ==================== Field Meta Label ==================== */

type FieldTypeTag = 'int' | 'number' | 'string' | 'ASCII' | 'boolean' | 'string[]' | 'enum';

function FieldLabelContent({
    label,
    fieldKey,
    prefix,
}: {
    label: string;
    fieldKey?: string;
    prefix?: React.ReactNode;
}) {
    return (
        <span className="arc-flabel">
            {prefix}
            <span className="arc-flabel__text">{label}</span>
            {fieldKey && <code className="arc-flabel__meta">{fieldKey}</code>}
        </span>
    );
}

function typePlaceholder(typeTag?: FieldTypeTag): string {
    switch (typeTag) {
        case 'int':
            return 'int';
        case 'number':
            return 'number';
        case 'ASCII':
            return 'string (ASCII)';
        case 'string[]':
            return 'string[]';
        case 'boolean':
            return 'boolean';
        default:
            return 'string';
    }
}

/* ==================== Primer Text Field ==================== */

interface PrimerTextFieldProps {
    label: string;
    fieldKey?: string;
    typeTag?: FieldTypeTag;
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
    caption?: string;
    error?: string;
    warning?: string;
    required?: boolean;
    disabled?: boolean;
    monospace?: boolean;
    inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
    list?: string;
    fullWidth?: boolean;
}

export function PrimerTextField({
    label,
    fieldKey,
    typeTag,
    value,
    onChange,
    error,
    warning,
    required,
    disabled,
    monospace,
    inputMode,
    list,
    fullWidth,
}: PrimerTextFieldProps) {
    const resolvedInputMode =
        inputMode ??
        (typeTag === 'int' ? 'numeric' : typeTag === 'number' ? 'decimal' : undefined);
    const useMono =
        monospace ?? (typeTag === 'int' || typeTag === 'number' || typeTag === 'ASCII');

    return (
        <div className={`arc-fcell${fullWidth ? ' arc-fcell--full' : ''}`}>
            <FormControl required={required} disabled={disabled}>
                <FormControl.Label>
                    <FieldLabelContent label={label} fieldKey={fieldKey} />
                </FormControl.Label>
                <TextInput
                    block
                    monospace={useMono}
                    inputMode={resolvedInputMode}
                    list={list}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={typePlaceholder(typeTag)}
                    spellCheck={false}
                />
                {error ? (
                    <FormControl.Validation variant="error">{error}</FormControl.Validation>
                ) : warning ? (
                    <FormControl.Caption>
                        <span className="arc-fwarn">
                            <AlertIcon size={12} />
                            <span>{warning}</span>
                        </span>
                    </FormControl.Caption>
                ) : null}
            </FormControl>
        </div>
    );
}

/* ==================== Primer Select Field ==================== */

interface PrimerSelectFieldProps {
    label: string;
    labelPrefix?: React.ReactNode;
    fieldKey?: string;
    typeTag?: FieldTypeTag;
    value: string;
    onChange: (val: string) => void;
    options: { value: string | number; label: string }[];
    caption?: string;
    error?: string;
    warning?: string;
    required?: boolean;
    disabled?: boolean;
    fullWidth?: boolean;
}

export function PrimerSelectField({
    label,
    labelPrefix,
    fieldKey,
    value,
    onChange,
    options,
    error,
    warning,
    required,
    disabled,
    fullWidth,
}: PrimerSelectFieldProps) {
    const hasCurrent = options.some((o) => String(o.value) === String(value));
    return (
        <div className={`arc-fcell${fullWidth ? ' arc-fcell--full' : ''}`}>
            <FormControl required={required} disabled={disabled}>
                <FormControl.Label>
                    <FieldLabelContent label={label} fieldKey={fieldKey} prefix={labelPrefix} />
                </FormControl.Label>
                <Select block value={value} onChange={(e) => onChange(e.target.value)}>
                    {!hasCurrent && value !== '' && (
                        <Select.Option value={value}>{value}（当前值）</Select.Option>
                    )}
                    {options.map((o) => (
                        <Select.Option key={String(o.value)} value={String(o.value)}>
                            {o.label}
                        </Select.Option>
                    ))}
                </Select>
                {error ? (
                    <FormControl.Validation variant="error">{error}</FormControl.Validation>
                ) : warning ? (
                    <FormControl.Caption>
                        <span className="arc-fwarn">
                            <AlertIcon size={12} />
                            <span>{warning}</span>
                        </span>
                    </FormControl.Caption>
                ) : null}
            </FormControl>
        </div>
    );
}

/* ==================== Primer Checkbox Field ==================== */

interface PrimerCheckboxFieldProps {
    label: string;
    fieldKey?: string;
    caption?: string;
    warning?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
}

export function PrimerCheckboxField({
    label,
    fieldKey,
    warning,
    checked,
    onChange,
    disabled,
}: PrimerCheckboxFieldProps) {
    return (
        <div className="arc-check-field">
            <FormControl layout="horizontal" disabled={disabled}>
                <Checkbox checked={checked} onChange={(e) => onChange(e.target.checked)} />
                <FormControl.Label>
                    <FieldLabelContent label={label} fieldKey={fieldKey} />
                </FormControl.Label>
                {warning ? (
                    <FormControl.Caption>
                        <span className="arc-fwarn">
                            <AlertIcon size={12} />
                            <span>{warning}</span>
                        </span>
                    </FormControl.Caption>
                ) : null}
            </FormControl>
        </div>
    );
}
