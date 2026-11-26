import { useState } from 'react';
import { Input, Select } from '../ui';

const OTHER = '__other';

/** Pick from a list. "Something else" opens a text field for a value that is not listed. */
export function ChoiceField({ label, value, onChange, options, emptyLabel, required }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  /** Text of the empty choice. Left out, one must be picked from the list. */
  emptyLabel?: string;
  required?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  // The current value stays choosable even when it is not one of the options.
  const list = [...new Set([...options, ...(value && !custom ? [value] : [])])];

  return (
    <div className="min-w-0 space-y-2">
      <Select
        label={label}
        required={required && !custom}
        value={custom ? OTHER : value}
        onChange={(e) => {
          const next = e.target.value;
          setCustom(next === OTHER);
          onChange(next === OTHER ? '' : next);
        }}
        options={[
          { value: '', label: emptyLabel ?? 'Choose' },
          ...list.map((o) => ({ value: o, label: o })),
          { value: OTHER, label: 'Something else' },
        ]}
      />
      {custom && (
        <Input aria-label={`${label}, typed`} placeholder="Type it" required={required} autoFocus
          value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
