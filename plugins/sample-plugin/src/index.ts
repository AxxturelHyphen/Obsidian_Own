export interface PluginContext {
  appVersion: string;
  registerCommand: (command: { id: string; name: string; run: () => void }) => void;
}

export const activate = (context: PluginContext) => {
  context.registerCommand({
    id: 'sample-plugin-hello',
    name: 'Sample Plugin Hello',
    run: () => {
      console.info(`Hello from sample plugin running against ${context.appVersion}`);
    }
  });
};
