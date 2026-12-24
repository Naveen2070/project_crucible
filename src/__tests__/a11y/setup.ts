import '@testing-library/jest-dom';
import * as matchers from 'vitest-axe/matchers';
import { expect } from 'vitest';
import { initRegistry } from '../../plugins/loader';

expect.extend(matchers);

declare module 'vitest' {
  export interface Assertion<T = any> {
    toHaveNoViolations(): T;
  }
}

// Initialize registry for tests
await initRegistry(process.cwd());

// jsdom has no canvas and logs "Not implemented" whenever axe probes for one.
// Returning null is what jsdom does anyway, without the warning.
HTMLCanvasElement.prototype.getContext = () => null;
