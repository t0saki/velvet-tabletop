declare module 'nosleep.js' {
  export default class NoSleep {
    get isEnabled(): boolean;
    enable(): Promise<unknown>;
    disable(): void;
  }
}
