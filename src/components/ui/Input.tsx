import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  rounded?: 'xl' | 'full';
}

export const Input = forwardRef<HTMLInputElement, Props>(function Input(
  { label, error, leftIcon, rightSlot, rounded = 'xl', className, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const errId = `${inputId}-err`;
  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-bold text-slate-800">
        {label}
      </label>
      <div className="relative">
        {leftIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400"
          >
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          className={cn(
            'w-full border bg-white py-2.5 text-sm text-slate-900 shadow-soft transition-colors focus:border-rose-400 focus:outline-none',
            rounded === 'full' ? 'rounded-full' : 'rounded-xl',
            leftIcon ? 'pl-10' : 'pl-3.5',
            rightSlot ? 'pr-11' : 'pr-3.5',
            error ? 'border-red-500' : 'border-slate-300',
            className,
          )}
          {...rest}
        />
        {rightSlot && (
          <div className="absolute inset-y-0 right-2 flex items-center">{rightSlot}</div>
        )}
      </div>
      {error && (
        <p id={errId} role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
});
