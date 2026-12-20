// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { FeedbackProvider, feedback } from '../context/FeedbackContext';
import { ThemeProvider } from '../context/ThemeContext';
import { WorkZoneMap } from '../components/maps/WorkZoneMap';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

const createStorageMock = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
};

describe('Phase 4 UI Resilience, Accessible Dialogs & Map Wrapper', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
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

  it('catches rendering crashes in ErrorBoundary and recovers cleanly when reset', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldCrash = true;

    const UnstableWidget: React.FC = () => {
      if (shouldCrash) {
        throw new Error('Simulated WebGL telemetry failure');
      }
      return <div>Widget recovered cleanly</div>;
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <ErrorBoundary variant="widget" fallbackTitle="Widget Interrupted">
          <UnstableWidget />
        </ErrorBoundary>
      );
    });

    const alertRegion = container.querySelector('[role="alert"]');
    expect(alertRegion?.textContent).toContain('Widget Interrupted');
    expect(alertRegion?.textContent).toContain('Simulated WebGL telemetry failure');

    shouldCrash = false;
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Retry View')
    );
    expect(retryBtn).toBeTruthy();

    act(() => {
      retryBtn?.click();
    });

    expect(container.textContent).toContain('Widget recovered cleanly');
  });

  it('renders accessible FeedbackProvider toast notifications and dismisses on click', () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <FeedbackProvider>
          <div>Workspace active</div>
        </FeedbackProvider>
      );
    });

    act(() => {
      feedback.error('Inspection validation failed on zone 4.', 'Validation Error');
    });

    const region = container.querySelector('[role="region"][aria-label="Notifications"]');
    expect(region).toBeTruthy();
    expect(region?.textContent).toContain('Validation Error');
    expect(region?.textContent).toContain('Inspection validation failed on zone 4.');

    const dismissBtn = container.querySelector('button[aria-label="Dismiss notification"]') as HTMLButtonElement | null;
    expect(dismissBtn).toBeTruthy();

    act(() => {
      dismissBtn?.click();
    });

    expect(container.querySelector('[role="region"][aria-label="Notifications"]')).toBeNull();
  });

  it('resolves FeedbackProvider confirm() and prompt() native <dialog> workflows cleanly', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <FeedbackProvider>
          <div>Dialog host</div>
        </FeedbackProvider>
      );
    });

    let confirmPromise!: Promise<boolean>;
    act(() => {
      confirmPromise = feedback.confirm({
        title: 'Revoke QR Credential',
        message: 'Worker will be blocked at site gates.',
        confirmLabel: 'Revoke Badge',
        destructive: true,
      });
    });

    const dialogEl = container.querySelector('dialog');
    expect(dialogEl).toBeTruthy();
    expect(dialogEl?.textContent).toContain('Revoke QR Credential');

    const confirmBtn = Array.from(dialogEl?.querySelectorAll('button') || []).find((b) =>
      b.textContent?.includes('Revoke Badge')
    );
    expect(confirmBtn).toBeTruthy();

    await act(async () => {
      confirmBtn?.click();
    });
    expect(await confirmPromise).toBe(true);

    let promptPromise!: Promise<string | null>;
    act(() => {
      promptPromise = feedback.prompt({
        title: 'Document Review Notes',
        message: 'Provide review notes.',
        label: 'Review Notes',
        confirmLabel: 'Submit Review',
      });
    });

    const textarea = container.querySelector('dialog textarea') as HTMLTextAreaElement | null;
    expect(textarea).toBeTruthy();

    await act(async () => {
      if (textarea) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
        setter?.call(textarea, 'Verified concrete mix ratio sheet');
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    const form = container.querySelector('dialog form') as HTMLFormElement | null;
    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(await promptPromise).toBe('Verified concrete mix ratio sheet');
  });

  it('mounts WorkZoneMap with accessible region landmark and empty filter fallback', () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <ThemeProvider>
          <WorkZoneMap zones={[]} />
        </ThemeProvider>
      );
    });

    const region = container.querySelector('[role="region"][aria-label="Infrastructure Work Zones Map"]');
    expect(region).toBeTruthy();
    expect(container.textContent).toContain('No Matching Work Zones');
  });
});
