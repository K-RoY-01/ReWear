import { cloneElement, forwardRef, isValidElement, useId } from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*                                  Field shell                               */
/* -------------------------------------------------------------------------- */

export interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
  optionalLabel?: string;
}

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  className,
  children,
  optionalLabel,
}: FieldProps) {
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label htmlFor={htmlFor} className="text-[0.8125rem] font-medium text-ink">
            {label}
            {required ? (
              <span className="ml-0.5 text-[#B4453A]" aria-hidden>
                *
              </span>
            ) : (
              optionalLabel && <span className="ml-1 text-xs font-normal text-muted">{optionalLabel}</span>
            )}
          </label>
        </div>
      )}
      {/*
        The message lives below the control, so screen readers only hear it once, when it appears.
        Linking it back means tabbing into a rejected field announces why it was rejected.
      */}
      {error && htmlFor && isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ 'aria-describedby'?: string }>, {
            'aria-describedby': `${htmlFor}-error`,
          })
        : children}
      {error ? (
        <p className="field-error" id={htmlFor ? `${htmlFor}-error` : undefined} role="alert">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

const CONTROL =
  'w-full rounded-xl border bg-white px-3.5 text-sm text-ink placeholder:text-muted-light transition-colors duration-150 focus:outline-none disabled:cursor-not-allowed disabled:bg-cream disabled:text-muted';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, leadingIcon, trailingSlot, ...props },
  ref,
) {
  return (
    <div className="relative">
      {leadingIcon && (
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
          {leadingIcon}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          CONTROL,
          'h-11',
          leadingIcon && 'pl-10',
          trailingSlot && 'pr-11',
          invalid
            ? 'border-[#D08E85] focus:border-[#B4453A] focus:ring-2 focus:ring-[#B4453A]/15'
            : 'border-line-strong focus:border-forest focus:ring-2 focus:ring-forest/15',
          className,
        )}
        {...props}
      />
      {trailingSlot && <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailingSlot}</span>}
    </div>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, rows = 4, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(
        CONTROL,
        'resize-y py-2.5 leading-relaxed',
        invalid
          ? 'border-[#D08E85] focus:border-[#B4453A] focus:ring-2 focus:ring-[#B4453A]/15'
          : 'border-line-strong focus:border-forest focus:ring-2 focus:ring-forest/15',
        className,
      )}
      {...props}
    />
  );
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid, children, ...props },
  ref,
) {
  return (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          CONTROL,
          'h-11 cursor-pointer appearance-none pr-10',
          invalid
            ? 'border-[#D08E85] focus:border-[#B4453A] focus:ring-2 focus:ring-[#B4453A]/15'
            : 'border-line-strong focus:border-forest focus:ring-2 focus:ring-forest/15',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/*                              Checkbox / radio                              */
/* -------------------------------------------------------------------------- */

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, label, description, id, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        className="mt-0.5 h-4.5 w-4.5 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white transition-colors checked:border-forest checked:bg-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 16 16\' fill=\'none\'%3E%3Cpath d=\'M3.5 8.5l2.8 2.8 6-6.6\' stroke=\'white\' stroke-width=\'1.8\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E")',
          backgroundSize: '100% 100%',
        }}
        {...props}
      />
      {(label || description) && (
        <label htmlFor={inputId} className="cursor-pointer select-none text-[0.8125rem] leading-snug">
          {label && <span className="font-medium text-ink">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
        </label>
      )}
    </div>
  );
});

export interface RadioGroupProps<T extends string> {
  name: string;
  value: T | undefined;
  onChange: (value: T) => void;
  options: { value: T; label: string; description?: string; icon?: React.ReactNode }[];
  columns?: 1 | 2 | 3;
  label?: string;
}

export function RadioGroup<T extends string>({
  name,
  value,
  onChange,
  options,
  columns = 2,
  label,
}: RadioGroupProps<T>) {
  return (
    <fieldset>
      {label && <legend className="mb-2 text-[0.8125rem] font-medium text-ink">{label}</legend>}
      <div
        className={cn(
          'grid gap-2',
          columns === 1 && 'grid-cols-1',
          columns === 2 && 'grid-cols-1 sm:grid-cols-2',
          columns === 3 && 'grid-cols-2 sm:grid-cols-3',
        )}
      >
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition-all duration-150',
                checked
                  ? 'border-forest bg-forest-50 text-forest-900 shadow-soft'
                  : 'border-line-strong bg-white text-ink hover:border-forest-300 hover:bg-forest-50/40',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
                  checked ? 'border-forest' : 'border-line-strong',
                )}
              >
                {checked && <span className="h-2 w-2 rounded-full bg-forest" />}
              </span>
              {option.icon}
              <span className="min-w-0 font-medium">{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Toggle                                   */
/* -------------------------------------------------------------------------- */

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, description, id, disabled }: ToggleProps) {
  const generatedId = useId();
  const toggleId = id ?? generatedId;
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={toggleId} className="cursor-pointer select-none">
        <span className="block text-[0.8125rem] font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
      </label>
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-forest' : 'bg-line-strong',
        )}
      >
        <span
          className={cn(
            /*
             * `left-0.5` anchors the knob explicitly. Without it the knob's
             * static position is centred by the button's default
             * `text-align: center`, which adds a phantom 12px offset and pushes
             * the knob outside the track once the ON transform is applied.
             */
            'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-editorial',
            checked ? 'translate-x-5' : 'translate-x-0',
          )}
        />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Chip selectors                              */
/* -------------------------------------------------------------------------- */

export interface ChipProps {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function Chip({ active, onClick, children, className, ariaLabel }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.8125rem] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-1',
        active
          ? 'border-forest bg-forest text-white'
          : 'border-line-strong bg-white text-ink-soft hover:border-forest-300 hover:bg-forest-50',
        className,
      )}
    >
      {children}
    </button>
  );
}
