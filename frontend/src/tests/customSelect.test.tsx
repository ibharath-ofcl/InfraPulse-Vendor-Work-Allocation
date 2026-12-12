// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CustomSelect, extractOptionsFromChildren } from '../components/common/CustomSelect';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('CustomSelect component', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    document.body.innerHTML = '';
  });

  function renderSelect(ui: React.ReactElement) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(ui);
    });
    return container;
  }

  it('extracts option values and labels from JSX option children and fragments', () => {
    const parsed = extractOptionsFromChildren(
      <>
        <option value="ALL">All Projects</option>
        <option value="PRJ-1">Pune Ring Road</option>
        <option disabled>Disabled Option</option>
      </>,
    );

    expect(parsed).toEqual([
      { value: 'ALL', label: 'All Projects', description: undefined, disabled: false },
      { value: 'PRJ-1', label: 'Pune Ring Road', description: undefined, disabled: false },
      { value: 'Disabled Option', label: 'Disabled Option', description: undefined, disabled: true },
    ]);
  });

  it('opens a spaced portal listbox on click and triggers synthetic onChange on option click', () => {
    const onChange = vi.fn();
    const host = renderSelect(
      <CustomSelect
        value="opt-1"
        onChange={onChange}
        options={[
          { value: 'opt-1', label: 'Pune Ring Road', description: 'PRJ-PUN-505 • ACTIVE' },
          { value: 'opt-2', label: 'Cyberabad Spine', description: 'PRJ-HYD-404 • ACTIVE' },
        ]}
      />,
    );

    const trigger = host.querySelector('button[role="combobox"]') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Pune Ring Road');

    act(() => {
      trigger.click();
    });

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const listbox = document.body.querySelector('[role="listbox"]') as HTMLElement;
    expect(listbox).toBeTruthy();
    expect(listbox.className).toContain('gap-1.5');

    const options = Array.from(listbox.querySelectorAll('[role="option"]')) as HTMLButtonElement[];
    expect(options).toHaveLength(2);
    expect(options[0].getAttribute('aria-selected')).toBe('true');
    expect(options[1].textContent).toContain('Cyberabad Spine');
    expect(options[1].textContent).toContain('PRJ-HYD-404 • ACTIVE');

    act(() => {
      options[1].click();
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe('opt-2');
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();
  });

  it('supports keyboard ArrowDown, Enter selection, and Escape closing', () => {
    const onChange = vi.fn();
    const host = renderSelect(
      <CustomSelect value="LOW" onChange={onChange}>
        <option value="LOW">LOW</option>
        <option value="MEDIUM">MEDIUM</option>
        <option value="HIGH">HIGH</option>
      </CustomSelect>,
    );

    const trigger = host.querySelector('button[role="combobox"]') as HTMLButtonElement;

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeTruthy();

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe('MEDIUM');

    // Open again and press Escape
    act(() => {
      trigger.click();
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeTruthy();
    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();
  });
});
