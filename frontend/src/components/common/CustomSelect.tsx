import React, {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur?: () => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  title?: string;
  options?: CustomSelectOption[];
  children?: React.ReactNode;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
}

function getNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return getNodeText(props.children);
  }
  return '';
}

export function extractOptionsFromChildren(children: React.ReactNode): CustomSelectOption[] {
  const result: CustomSelectOption[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    if (child.type === Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...extractOptionsFromChildren(fragProps.children));
      return;
    }

    if (child.type === 'option') {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
        'data-description'?: string;
      };
      const label = getNodeText(props.children).replace(/\s+/g, ' ').trim();
      const value = props.value !== undefined ? String(props.value) : label;
      result.push({
        value,
        label,
        description: props['data-description'],
        disabled: Boolean(props.disabled),
      });
      return;
    }

    if (child.type === 'optgroup') {
      const groupProps = child.props as { children?: React.ReactNode };
      result.push(...extractOptionsFromChildren(groupProps.children));
    }
  });

  return result;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onBlur,
  disabled = false,
  required = false,
  placeholder = 'Select an option...',
  className = '',
  title,
  options: optionsProp,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}) => {
  const generatedId = useId();
  const triggerId = id || `custom-select-${generatedId}`;
  const listboxId = `custom-select-listbox-${generatedId}`;

  const parsedOptions = useMemo(
    () => (optionsProp && optionsProp.length > 0 ? optionsProp : extractOptionsFromChildren(children)),
    [optionsProp, children],
  );

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue !== undefined) return String(defaultValue);
    return parsedOptions[0]?.value ?? '';
  });

  const currentValue = isControlled ? String(value) : internalValue;
  const selectedOption = parsedOptions.find((o) => o.value === currentValue);
  const displayLabel = selectedOption?.label ?? (parsedOptions.length > 0 && !isControlled ? parsedOptions[0].label : placeholder);

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPosition, setMenuPosition] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({ buffer: '', timer: null });

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const gap = 6;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const spaceBelow = viewportHeight - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const placeTop = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availableHeight = placeTop ? spaceAbove : spaceBelow;

    const maxWidth = Math.max(220, viewportWidth - margin * 2);
    const minWidth = Math.min(Math.max(rect.width, 230), maxWidth);
    const clampedLeft = Math.min(Math.max(margin, rect.left), viewportWidth - minWidth - margin);

    setMenuPosition({
      top: placeTop ? undefined : rect.bottom + gap,
      bottom: placeTop ? viewportHeight - rect.top + gap : undefined,
      left: clampedLeft,
      minWidth,
      maxWidth,
      maxHeight: Math.min(340, Math.max(150, availableHeight)),
      placement: placeTop ? 'top' : 'bottom',
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleScrollOrResize = () => updateMenuPosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  const highlightOption = useCallback((idx: number) => {
    setHighlightedIndex(idx);
    optionRefs.current[idx]?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  // Initialize highlighted option when opening
  useEffect(() => {
    if (!open) return;
    const selectedIdx = parsedOptions.findIndex((o) => o.value === currentValue && !o.disabled);
    const firstEnabledIdx = parsedOptions.findIndex((o) => !o.disabled);
    const targetIdx = selectedIdx >= 0 ? selectedIdx : firstEnabledIdx;
    setHighlightedIndex(targetIdx);

    requestAnimationFrame(() => {
      if (targetIdx >= 0) {
        optionRefs.current[targetIdx]?.scrollIntoView?.({ block: 'nearest' });
      }
    });
  }, [open, parsedOptions, currentValue]);

  // Close when another CustomSelect opens
  useEffect(() => {
    const handleOtherOpen = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail !== triggerId) {
        setOpen(false);
      }
    };
    window.addEventListener('infrapulse:select-open', handleOtherOpen);
    return () => window.removeEventListener('infrapulse:select-open', handleOtherOpen);
  }, [triggerId]);

  useEffect(() => {
    if (open) {
      window.dispatchEvent(new CustomEvent('infrapulse:select-open', { detail: triggerId }));
    }
  }, [open, triggerId]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
      onBlur?.();
    };

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open, onBlur]);

  const commitValue = useCallback(
    (option: CustomSelectOption) => {
      if (option.disabled || disabled) return;
      if (!isControlled) {
        setInternalValue(option.value);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: option.value, name: name || '' },
          currentTarget: { value: option.value, name: name || '' },
        } as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setOpen(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
    },
    [disabled, isControlled, name, onChange],
  );

  const moveHighlight = useCallback(
    (step: 1 | -1) => {
      if (parsedOptions.length === 0) return;
      const start = highlightedIndex;
      for (let i = 1; i <= parsedOptions.length; i += 1) {
        const idx = (start + step * i + parsedOptions.length) % parsedOptions.length;
        if (!parsedOptions[idx].disabled) {
          highlightOption(idx);
          return;
        }
      }
    },
    [highlightOption, highlightedIndex, parsedOptions],
  );

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        moveHighlight(1);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        moveHighlight(-1);
      }
      return;
    }

    if (e.key === 'Home' && open) {
      e.preventDefault();
      const firstIdx = parsedOptions.findIndex((o) => !o.disabled);
      if (firstIdx >= 0) highlightOption(firstIdx);
      return;
    }

    if (e.key === 'End' && open) {
      e.preventDefault();
      for (let i = parsedOptions.length - 1; i >= 0; i -= 1) {
        if (!parsedOptions[i].disabled) {
          highlightOption(i);
          break;
        }
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (highlightedIndex >= 0 && parsedOptions[highlightedIndex]) {
        commitValue(parsedOptions[highlightedIndex]);
      } else {
        setOpen(false);
      }
      return;
    }

    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }

    if (e.key === 'Tab' && open) {
      setOpen(false);
      onBlur?.();
      return;
    }

    // Typeahead quick jump
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const char = e.key.toLowerCase();
      typeaheadRef.current.buffer += char;
      if (typeaheadRef.current.timer) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
      typeaheadRef.current.timer = window.setTimeout(() => {
        typeaheadRef.current.buffer = '';
      }, 450);

      const query = typeaheadRef.current.buffer;
      const startIdx = highlightedIndex >= 0 ? highlightedIndex + 1 : 0;
      for (let offset = 0; offset < parsedOptions.length; offset += 1) {
        const idx = (startIdx + offset) % parsedOptions.length;
        const opt = parsedOptions[idx];
        if (!opt.disabled && opt.label.toLowerCase().startsWith(query)) {
          if (!open) {
            commitValue(opt);
          } else {
            highlightOption(idx);
          }
          break;
        }
      }
    }
  };

  // Preserve caller's layout/surface classes while giving clean defaults if omitted
  const hasTransparentBg = /\bbg-transparent\b/.test(className);
  const hasBg = /\bbg-/.test(className);
  const hasBorder = /\bborder(-|$|\s)/.test(className);
  const hasPadding = /\b(px|py|p)-/.test(className);
  const hasRounded = /\brounded/.test(className);
  const hasTextSize = /\btext-(xs|sm|base|lg|\[)/.test(className);

  const defaultTokens = [
    !hasBg ? 'bg-surface-card' : '',
    !hasBorder && !hasTransparentBg ? 'border border-surface-border' : '',
    !hasPadding && !hasTransparentBg ? 'px-3 py-2' : '',
    !hasRounded && !hasTransparentBg ? 'rounded-lg' : '',
    !hasTextSize ? 'text-sm' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          required={required}
          disabled={disabled}
          value={currentValue}
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            if (!disabled) {
              setOpen(true);
              triggerRef.current?.focus();
            }
          }}
          className="sr-only pointer-events-none"
        />
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        aria-disabled={disabled}
        disabled={disabled}
        title={title || displayLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`infrapulse-select-trigger inline-flex items-center justify-between gap-2 text-left max-w-full min-w-0 overflow-hidden transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 ${defaultTokens} ${className} ${
          open && !hasTransparentBg ? 'ring-2 ring-blue-500/20 border-blue-600' : ''
        }`}
      >
        <span className={`truncate flex-1 min-w-0 ${!selectedOption ? 'text-ink-muted' : ''}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-ink-secondary transition-transform duration-150 ${
            open ? 'rotate-180 text-blue-600' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        menuPosition &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuPosition.top,
              bottom: menuPosition.bottom,
              left: menuPosition.left,
              minWidth: menuPosition.minWidth,
              maxWidth: menuPosition.maxWidth,
              zIndex: 9999,
            }}
            className="infrapulse-select-menu liquid-glass-panel rounded-2xl shadow-[0_20px_50px_-10px_rgba(15,23,42,0.32)] p-2 animate-in fade-in duration-100"
          >
            <div
              id={listboxId}
              role="listbox"
              aria-labelledby={triggerId}
              style={{ maxHeight: menuPosition.maxHeight }}
              className="overflow-y-auto custom-scrollbar flex flex-col gap-1.5"
            >
              {parsedOptions.length === 0 ? (
                <div className="px-3.5 py-2.5 text-sm text-ink-secondary">
                  No options available
                </div>
              ) : (
                parsedOptions.map((option, idx) => {
                  const isSelected = option.value === currentValue;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={`${option.value}-${idx}`}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={option.disabled}
                      disabled={option.disabled}
                      onMouseEnter={() => {
                        if (!option.disabled) setHighlightedIndex(idx);
                      }}
                      onClick={() => commitValue(option)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-left text-sm leading-snug flex items-center justify-between gap-3 transition-colors border ${
                        isSelected
                          ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold border-blue-500/25'
                          : isHighlighted
                            ? 'bg-black/[0.04] dark:bg-white/[0.08] text-ink-primary border-transparent'
                            : 'bg-transparent text-ink-primary border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.08]'
                      } ${option.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="whitespace-normal break-words">{option.label}</div>
                        {option.description && (
                          <div className="text-xs text-ink-secondary mt-0.5 whitespace-normal break-words font-normal">
                            {option.description}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 shrink-0 text-blue-600" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
