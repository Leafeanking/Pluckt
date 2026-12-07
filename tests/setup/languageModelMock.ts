import type {
  LanguageModelAvailability,
  LanguageModelCreateOptions,
  LanguageModelPromptOptions,
  LanguageModelSession,
  LanguageModelStatic,
} from '../../src/types/language-model';

export interface BuiltInAiMockConfig {
  availability?: LanguageModelAvailability;
  responseJsonOrText?: string | Record<string, unknown>;
  shouldRejectPrompt?: Error | null;
  downloadProgressSteps?: Array<{ loaded: number; total: number }>;
}

export interface RecordedAiSession {
  id: number;
  destroyed: boolean;
  createOptions?: LanguageModelCreateOptions;
  prompts: Array<{ input: string; options?: LanguageModelPromptOptions }>;
}

let sessionCounter = 0;
let sessions: RecordedAiSession[] = [];

export function disableBuiltInAi(): void {
  Reflect.deleteProperty(globalThis, 'LanguageModel');
}

export function resetBuiltInAiMock(): void {
  sessions = [];
  sessionCounter = 0;
  disableBuiltInAi();
}

export function getCreatedAiSessions(): RecordedAiSession[] {
  return sessions;
}

export function getActiveAiSessionCount(): number {
  return sessions.filter((s) => !s.destroyed).length;
}

export function configureBuiltInAi(config: BuiltInAiMockConfig = {}): void {
  const {
    availability = 'available',
    responseJsonOrText = {},
    shouldRejectPrompt = null,
    downloadProgressSteps = [],
  } = config;

  const mockLanguageModel: LanguageModelStatic = {
    async availability() {
      return availability;
    },
    async params() {
      return {
        defaultTopK: 3,
        maxTopK: 128,
        defaultTemperature: 1,
        maxTemperature: 2,
      };
    },
    async create(options?: LanguageModelCreateOptions) {
      if (availability === 'unavailable') {
        throw new Error('LanguageModel is unavailable on this device.');
      }
      if (options?.monitor && downloadProgressSteps.length > 0) {
        const listeners: Array<(e: { loaded: number; total: number }) => void> = [];
        options.monitor({
          addEventListener(_type, listener) {
            listeners.push(listener);
          },
        });
        for (const step of downloadProgressSteps) {
          for (const listener of listeners) {
            listener(step);
          }
        }
      }

      const record: RecordedAiSession = {
        id: ++sessionCounter,
        destroyed: false,
        createOptions: options,
        prompts: [],
      };
      sessions.push(record);

      const session: LanguageModelSession = {
        async prompt(input: string, promptOptions?: LanguageModelPromptOptions) {
          if (record.destroyed) {
            throw new Error('Cannot prompt a destroyed LanguageModel session.');
          }
          record.prompts.push({ input, options: promptOptions });
          if (shouldRejectPrompt) {
            throw shouldRejectPrompt;
          }
          return typeof responseJsonOrText === 'string'
            ? responseJsonOrText
            : JSON.stringify(responseJsonOrText);
        },
        async *promptStreaming(
          input: string,
          promptOptions?: LanguageModelPromptOptions,
        ) {
          const text = await session.prompt(input, promptOptions);
          yield text;
        },
        destroy() {
          record.destroyed = true;
        },
      };
      return session;
    },
  };

  Object.defineProperty(globalThis, 'LanguageModel', {
    value: mockLanguageModel,
    writable: true,
    configurable: true,
  });
}
