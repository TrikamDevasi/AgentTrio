import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type GeminiModelsClient,
  generateStructuredJson,
  LlmTimeoutError,
  RequestCancelledError,
} from './gemini';

function makeMockClient(
  impl: GeminiModelsClient['models']['generateContent']
): GeminiModelsClient {
  return {
    models: {
      generateContent: impl,
    },
  };
}

test('generateStructuredJson parses valid JSON response and rejects empty responses', async () => {
  const validClient = makeMockClient(async () => ({
    text: '{"ok":true,"count":3}',
  }) as Awaited<ReturnType<GeminiModelsClient['models']['generateContent']>>);

  const parsed = await generateStructuredJson<{ ok: boolean; count: number }>({
    systemInstruction: 'sys',
    contents: 'user',
    responseSchema: {},
    client: validClient,
  });
  assert.deepEqual(parsed, { ok: true, count: 3 });

  const emptyClient = makeMockClient(async () => ({
    text: '   ',
  }) as Awaited<ReturnType<GeminiModelsClient['models']['generateContent']>>);

  await assert.rejects(
    () =>
      generateStructuredJson({
        systemInstruction: 'sys',
        contents: 'user',
        responseSchema: {},
        maxRetries: 0,
        client: emptyClient,
      }),
    /empty JSON response/
  );
});

test('generateStructuredJson retries malformed JSON and retryable 503 errors, but not 400 errors', async () => {
  let syntaxCalls = 0;
  const recoveringSyntaxClient = makeMockClient(async () => {
    syntaxCalls += 1;
    return {
      text: syntaxCalls === 1 ? '{not-json' : '{"recovered":true}',
    } as Awaited<ReturnType<GeminiModelsClient['models']['generateContent']>>;
  });

  const recovered = await generateStructuredJson<{ recovered: boolean }>({
    systemInstruction: 'sys',
    contents: 'user',
    responseSchema: {},
    maxRetries: 1,
    client: recoveringSyntaxClient,
  });
  assert.equal(syntaxCalls, 2);
  assert.equal(recovered.recovered, true);

  let nonRetryCalls = 0;
  const badRequestClient = makeMockClient(async () => {
    nonRetryCalls += 1;
    throw new Error('400 INVALID_ARGUMENT');
  });

  await assert.rejects(
    () =>
      generateStructuredJson({
        systemInstruction: 'sys',
        contents: 'user',
        responseSchema: {},
        maxRetries: 2,
        client: badRequestClient,
      }),
    /400 INVALID_ARGUMENT/
  );
  assert.equal(nonRetryCalls, 1);

  let retryableCalls = 0;
  const unavailableClient = makeMockClient(async () => {
    retryableCalls += 1;
    throw new Error('503 UNAVAILABLE');
  });

  await assert.rejects(
    () =>
      generateStructuredJson({
        systemInstruction: 'sys',
        contents: 'user',
        responseSchema: {},
        maxRetries: 1,
        client: unavailableClient,
      }),
    /503 UNAVAILABLE/
  );
  assert.equal(retryableCalls, 2);
});

test('generateStructuredJson throws LlmTimeoutError on timeout and RequestCancelledError on abort', async () => {
  const slowClient = makeMockClient(
    async ({ config }) =>
      new Promise((_resolve, reject) => {
        config?.abortSignal?.addEventListener(
          'abort',
          () => reject(new Error('aborted')),
          { once: true }
        );
      })
  );

  await assert.rejects(
    () =>
      generateStructuredJson({
        systemInstruction: 'sys',
        contents: 'user',
        responseSchema: {},
        maxRetries: 0,
        timeoutMs: 15,
        client: slowClient,
      }),
    (err: unknown) => err instanceof LlmTimeoutError
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      generateStructuredJson({
        systemInstruction: 'sys',
        contents: 'user',
        responseSchema: {},
        signal: controller.signal,
        client: slowClient,
      }),
    (err: unknown) => err instanceof RequestCancelledError
  );
});
