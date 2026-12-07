import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { installChromeMock, type ChromeMockController } from './chromeMock';
import { resetBuiltInAiMock } from './languageModelMock';

export const chromeMock: ChromeMockController = installChromeMock();

beforeEach(() => {
  chromeMock.reset();
  resetBuiltInAiMock();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  document.title = '';
});

afterEach(() => {
  cleanup();
});
