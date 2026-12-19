import "@testing-library/jest-dom/vitest";

/** jsdom / Node 22+ may not expose a working localStorage in vitest. */
function installLocalStorageMock() {
  if (typeof globalThis.localStorage?.getItem === "function") return;
  const bag = new Map<string, string>();
  const mock = {
    getItem: (key: string) => (bag.has(key) ? bag.get(key)! : null),
    setItem: (key: string, value: string) => {
      bag.set(key, value);
    },
    removeItem: (key: string) => {
      bag.delete(key);
    },
    clear: () => bag.clear(),
    key: (index: number) => [...bag.keys()][index] ?? null,
    get length() {
      return bag.size;
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, writable: true });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", { value: mock, writable: true });
  }
}

installLocalStorageMock();

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
