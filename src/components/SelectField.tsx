import { useId } from 'react';

interface Props {
  label: string;
  value: string;
  options: [value: string, text: string, lang?: string][];
  onChange: (value: string) => void;
  hideLabel?: boolean;
}

/** Native select: the best supported choice for assistive technology and touch devices. */
export function SelectField({ label, value, options, onChange, hideLabel }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'font-semibold'}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="control max-w-full">
        {options.map(([v, text, lang]) => (
          <option key={v} value={v} lang={lang}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
