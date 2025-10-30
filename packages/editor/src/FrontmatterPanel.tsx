import { useMemo, useState, ChangeEvent, FormEvent } from 'react';
import type { FrontmatterPrimitive, FrontmatterRecord } from './frontmatter';

type FieldType = 'string' | 'number' | 'boolean' | 'string[]';

const inferType = (value: FrontmatterPrimitive): FieldType => {
  if (Array.isArray(value)) {
    return 'string[]';
  }

  if (typeof value === 'boolean') {
    return 'boolean';
  }

  if (typeof value === 'number') {
    return 'number';
  }

  return 'string';
};

const stringifyValue = (value: FrontmatterPrimitive, type: FieldType): string => {
  if (Array.isArray(value)) {
    return value.join(', ');
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  if (typeof value === 'number') {
    return Number.isNaN(value) ? '' : value.toString();
  }

  return value;
};

const castValue = (value: FrontmatterPrimitive, targetType: FieldType): FrontmatterPrimitive => {
  switch (targetType) {
    case 'boolean':
      if (typeof value === 'boolean') {
        return value;
      }
      if (Array.isArray(value)) {
        return value.some((item) => item === 'true' || item === '1');
      }
      if (typeof value === 'number') {
        return value !== 0;
      }
      return value === 'true' || value === '1';
    case 'number':
      if (typeof value === 'number') {
        return value;
      }
      if (Array.isArray(value)) {
        const first = value[0] ?? '';
        const parsed = Number(first);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      if (typeof value === 'boolean') {
        return value ? 1 : 0;
      }
      {
        const parsed = Number(value);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
    case 'string[]':
      if (Array.isArray(value)) {
        return value;
      }
      return [String(value)];
    default:
      if (Array.isArray(value)) {
        return value.join(', ');
      }
      return String(value);
  }
};

const coerceFromInput = (raw: string, type: FieldType): FrontmatterPrimitive => {
  switch (type) {
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'number': {
      const parsed = Number(raw);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    case 'string[]':
      return raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    default:
      return raw;
  }
};

export interface FrontmatterPanelProps {
  frontmatter: FrontmatterRecord;
  onChange: (frontmatter: FrontmatterRecord) => void;
  readOnly?: boolean;
  emptyMessage?: string;
}

export const FrontmatterPanel = ({
  frontmatter,
  onChange,
  readOnly = false,
  emptyMessage = 'No frontmatter properties'
}: FrontmatterPanelProps) => {
  const entries = useMemo(() => Object.entries(frontmatter), [frontmatter]);
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<FieldType>('string');
  const [newValue, setNewValue] = useState('');

  const handleValueChange = (key: string, type: FieldType) => (event: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) {
      return;
    }
    const nextValue = coerceFromInput(event.target.value, type);
    onChange({
      ...frontmatter,
      [key]: nextValue
    });
  };

  const handleTypeChange = (key: string) => (event: ChangeEvent<HTMLSelectElement>) => {
    if (readOnly) {
      return;
    }
    const targetType = event.target.value as FieldType;
    const current = frontmatter[key];
    const nextValue = castValue(current, targetType);
    onChange({
      ...frontmatter,
      [key]: nextValue
    });
  };

  const handleRemove = (key: string) => () => {
    if (readOnly) {
      return;
    }
    const { [key]: _discarded, ...rest } = frontmatter;
    onChange(rest);
  };

  const handleSubmitNew = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) {
      return;
    }
    const key = newKey.trim();
    if (!key || frontmatter[key]) {
      return;
    }
    const value = coerceFromInput(newValue, newType);
    onChange({
      ...frontmatter,
      [key]: value
    });
    setNewKey('');
    setNewValue('');
    setNewType('string');
  };

  return (
    <div className="monolith-frontmatter-panel">
      <header className="monolith-frontmatter-panel__header">
        <h3>Properties</h3>
      </header>
      <div className="monolith-frontmatter-panel__body">
        {entries.length === 0 ? (
          <p className="monolith-frontmatter-panel__empty">{emptyMessage}</p>
        ) : (
          entries.map(([key, value]) => {
            const fieldType = inferType(value);
            const displayValue = stringifyValue(value, fieldType);
            return (
              <div className="monolith-frontmatter-panel__row" key={key}>
                <div className="monolith-frontmatter-panel__label">{key}</div>
                <div className="monolith-frontmatter-panel__controls">
                  <select
                    className="monolith-frontmatter-panel__select"
                    value={fieldType}
                    onChange={handleTypeChange(key)}
                    disabled={readOnly}
                  >
                    <option value="string">Text</option>
                    <option value="number">Number</option>
                    <option value="boolean">Boolean</option>
                    <option value="string[]">List</option>
                  </select>
                  <input
                    className="monolith-frontmatter-panel__input"
                    value={displayValue}
                    onChange={handleValueChange(key, fieldType)}
                    placeholder="Value"
                    disabled={readOnly}
                  />
                  <button
                    type="button"
                    className="monolith-frontmatter-panel__remove"
                    onClick={handleRemove(key)}
                    disabled={readOnly}
                    aria-label={`Remove property ${key}`}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form className="monolith-frontmatter-panel__form" onSubmit={handleSubmitNew}>
        <h4>Add property</h4>
        <div className="monolith-frontmatter-panel__form-row">
          <input
            className="monolith-frontmatter-panel__input"
            value={newKey}
            onChange={(event) => setNewKey(event.target.value)}
            placeholder="Name"
            disabled={readOnly}
          />
          <select
            className="monolith-frontmatter-panel__select"
            value={newType}
            onChange={(event) => setNewType(event.target.value as FieldType)}
            disabled={readOnly}
          >
            <option value="string">Text</option>
            <option value="number">Number</option>
            <option value="boolean">Boolean</option>
            <option value="string[]">List</option>
          </select>
        </div>
        <input
          className="monolith-frontmatter-panel__input"
          value={newValue}
          onChange={(event) => setNewValue(event.target.value)}
          placeholder="Value"
          disabled={readOnly}
        />
        <button
          type="submit"
          className="monolith-frontmatter-panel__add"
          disabled={readOnly || !newKey.trim() || Boolean(frontmatter[newKey.trim()])}
        >
          Add
        </button>
      </form>
    </div>
  );
};

export default FrontmatterPanel;
