import {
  useEffect,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
} from "react";
import { formatArchitectural, type EighthInches } from "@subgrade/geometry";
import { parseArchitecturalLength } from "../utils/architecturalInput.js";
import { Button } from "./primitives.js";

export interface FieldGroupProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export function FieldGroup({
  id,
  label,
  hint,
  error,
  children,
  className,
}: FieldGroupProps) {
  const classes = ["sg-field", className].filter(Boolean).join(" ");
  return (
    <div className={classes}>
      <label className="sg-field__label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="sg-field__hint">{hint}</p>}
      {error && (
        <p className="sg-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  monospace?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function TextInput({
  hasError = false,
  monospace = false,
  className,
  ...rest
}: TextInputProps) {
  const classes = [
    "sg-input",
    monospace ? "sg-input--mono" : "",
    hasError ? "sg-input--error" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <input className={classes} aria-invalid={hasError || undefined} {...rest} />;
}

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  hint?: string;
  error?: string | null;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  className,
  ...rest
}: TextFieldProps) {
  return (
    <FieldGroup id={id} label={label} hint={hint} error={error} className={className}>
      <TextInput
        id={id}
        type="text"
        value={value}
        hasError={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </FieldGroup>
  );
}

export interface NumericFieldProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  hint?: string;
  error?: string | null;
  onCommit: (nextValue: number) => void;
  className?: string;
}

/**
 * Controlled numeric field that allows intermediate empty/draft edits
 * before validating and committing on Enter or blur.
 */
export function NumericField({
  id,
  label,
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  disabled,
  hint,
  error,
  onCommit,
  className,
}: NumericFieldProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === "") {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      setDraft(String(value));
      return;
    }
    if (parsed !== value) {
      onCommit(parsed);
    }
    setDraft(String(parsed));
  };

  return (
    <FieldGroup id={id} label={label} hint={hint} error={error} className={className}>
      <TextInput
        id={id}
        type="number"
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        disabled={disabled}
        value={draft}
        hasError={Boolean(error)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitDraft();
          }
        }}
      />
    </FieldGroup>
  );
}

export interface ArchitecturalLengthFieldProps {
  id: string;
  label: string;
  valueEighths: EighthInches;
  entityKey?: string;
  onCommitEighths: (nextEighths: EighthInches) => void;
  applyLabel?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Feet-inches architectural dimension input (e.g. `12'-6"`, `14'6 3/8"`).
 */
export function ArchitecturalLengthField({
  id,
  label,
  valueEighths,
  entityKey,
  onCommitEighths,
  applyLabel = "Apply",
  hint,
  disabled,
  className,
}: ArchitecturalLengthFieldProps) {
  const formatted = formatArchitectural(Math.round(valueEighths));
  const [draft, setDraft] = useState(formatted);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(formatted);
    setError(null);
  }, [formatted, entityKey]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseArchitecturalLength(draft);
    if (parsed === null) {
      setError('Enter positive ft-in (e.g. 12\'-6", 96")');
      return;
    }
    setError(null);
    onCommitEighths(parsed);
  };

  return (
    <form className={className} onSubmit={handleSubmit}>
      <FieldGroup id={id} label={label} hint={hint} error={error}>
        <div className="sg-field__inline">
          <TextInput
            id={id}
            type="text"
            monospace
            disabled={disabled}
            hasError={Boolean(error)}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
          />
          <Button type="submit" variant="primary" size="sm" disabled={disabled}>
            {applyLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}

export function SelectField({
  id,
  label,
  hint,
  error,
  className,
  children,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldGroup id={id} label={label} hint={hint} error={error} className={className}>
      <select
        id={id}
        className={`sg-select sg-select--full ${error ? "sg-select--error" : ""}`}
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {children}
      </select>
    </FieldGroup>
  );
}

export interface CheckboxFieldProps {
  id?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}

export function CheckboxField({
  id,
  label,
  checked,
  onChange,
  disabled,
  hint,
}: CheckboxFieldProps) {
  return (
    <div className="sg-checkbox-field">
      <label className="sg-checkbox" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          className="sg-checkbox__input"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="sg-checkbox__label">{label}</span>
      </label>
      {hint && <p className="sg-field__hint">{hint}</p>}
    </div>
  );
}
