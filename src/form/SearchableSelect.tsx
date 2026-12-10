import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { placeholder } from '../domain/catalogs';
import type { CatalogOption } from '../domain/catalogs';

type Props = {
  id: string;
  labelId: string;
  options: readonly CatalogOption[];
  value: string;
  onChange: (value: string) => void;
  required: boolean;
  invalid: boolean;
  describedBy?: string;
};

function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();
}

export function SearchableSelect({
  id, labelId, options, value, onChange, required, invalid, describedBy,
}: Props) {
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = `${id}-options`;
  const selectionIndex = options.findIndex((option) => option.id === value);
  const selection = options[selectionIndex];

  const matches = useMemo(() => {
    const filter = normalizeSearch(query ?? '');
    return filter ? options.filter(({ label }) => normalizeSearch(label).includes(filter)) : options;
  }, [options, query]);
  const active = matches[activeIndex];

  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[activeIndex];
    if (!open || !list || !item) return;

    const listBounds = list.getBoundingClientRect();
    const itemBounds = item.getBoundingClientRect();
    if (itemBounds.top < listBounds.top) {
      list.scrollTop -= listBounds.top - itemBounds.top;
    } else if (itemBounds.bottom > listBounds.bottom) {
      list.scrollTop += itemBounds.bottom - listBounds.bottom;
    }
  }, [activeIndex, matches, open]);

  function showOptions() {
    if (open) return;
    setOpen(true);
    setActiveIndex(selectionIndex);
  }

  function closeOptions() {
    setOpen(false);
    setQuery(null);
    setActiveIndex(-1);
  }

  function selectOption(option: CatalogOption) {
    onChange(option.id);
    closeOptions();
  }

  function search(text: string) {
    if (value) onChange('');
    setQuery(text);
    setOpen(true);
    setActiveIndex(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const index = open ? activeIndex : selectionIndex;
        const down = event.key === 'ArrowDown';
        setOpen(true);
        setActiveIndex(down
          ? Math.min(index + 1, matches.length - 1)
          : index < 0 ? matches.length - 1 : Math.max(index - 1, 0));
        break;
      }
      case 'Enter':
        if (open) {
          event.preventDefault();
          if (active) selectOption(active);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          closeOptions();
        }
        break;
    }
  }

  return (
    <div className="searchable-select">
      <input
        className="form-input"
        id={id}
        type="text"
        role="combobox"
        value={query ?? selection?.label ?? ''}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-required={required}
        aria-invalid={invalid || undefined}
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={open && active ? `${listId}-${active.id}` : undefined}
        onFocus={showOptions}
        onClick={showOptions}
        onBlur={closeOptions}
        onChange={(event) => search(event.currentTarget.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="searchable-popup" hidden={!open}>
        <ul
          className="searchable-options"
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          ref={listRef}
          hidden={matches.length === 0}
        >
          {open && matches.map((option, index) => (
            <li
              className="searchable-option"
              id={`${listId}-${option.id}`}
              key={option.id}
              role="option"
              aria-selected={value === option.id}
              data-active={index === activeIndex || undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
            >
              {option.label}
            </li>
          ))}
        </ul>
        {open && matches.length === 0 && (
          <p className="searchable-empty" role="status">No se encontraron opciones.</p>
        )}
      </div>
    </div>
  );
}
