import { useId, useState, type InputHTMLAttributes } from 'react';

interface ValidationFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  constraintHint?: string;
  errorMessage?: string | null;
  submitted?: boolean;
}

/**
 * Accessible input adhering to Modern Web Guidance:
 * - Permanent constraint hint rendered ABOVE the field (visible when software keyboard or autofill opens).
 * - Deferred validation state (:user-invalid + user-invalid-fallback + aria-invalid synced post-blur/submit).
 */
export function ValidationField({
  label,
  constraintHint,
  errorMessage,
  submitted = false,
  className = '',
  onBlur,
  ...inputProps
}: ValidationFieldProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-err`;
  const [touched, setTouched] = useState(false);

  const showError = Boolean((touched || submitted) && errorMessage);
  const describedBy = [constraintHint ? hintId : null, showError ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold text-[#1c1b1b]">
          {label}
        </label>
        {constraintHint && (
          <span id={hintId} className="text-[11px] text-[#6b6969]">
            {constraintHint}
          </span>
        )}
      </div>

      <input
        {...inputProps}
        id={inputId}
        aria-invalid={showError ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        onBlur={(e) => {
          setTouched(true);
          onBlur?.(e);
        }}
        className={`field-input w-full rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-2.5 text-sm text-[#1c1b1b] outline-none focus:border-[#1c1b1b] ${
          showError ? 'user-invalid-fallback' : ''
        } ${className}`}
      />

      {showError && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#b91c1c]">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
