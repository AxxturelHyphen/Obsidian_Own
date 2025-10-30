export {}; 

declare global {
  interface Window {
    monolith: {
      getVersion: () => Promise<string>;
    };
  }
}
