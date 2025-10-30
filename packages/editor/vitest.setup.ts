import '@testing-library/jest-dom';

if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    // Minimal matchMedia shim for CodeMirror interactions.
    window.matchMedia = () =>
      ({
        matches: false,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false
      }) as unknown as MediaQueryList;
  }
}

class ResizeObserverStub {
  observe(): void {
    // no-op
  }
  unobserve(): void {
    // no-op
  }
  disconnect(): void {
    // no-op
  }
}

if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
  // @ts-expect-error Polyfill for test environment.
  window.ResizeObserver = ResizeObserverStub;
}

if (typeof document !== 'undefined') {
  const originalCreateRange = document.createRange?.bind(document);
  document.createRange = () => {
    const range = originalCreateRange ? originalCreateRange() : ({} as Range);

    if (!range.getBoundingClientRect) {
      range.getBoundingClientRect = () =>
        ({
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          toJSON: () => ({})
        } as DOMRect);
    }

    if (!range.getClientRects) {
      range.getClientRects = () =>
        ({
          length: 0,
          item: () => null,
          [Symbol.iterator]: function* () {
            // no-op iterator
          }
        } as DOMRectList);
    }

    return range;
  };
}
