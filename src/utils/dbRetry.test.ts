import test from 'node:test';
import assert from 'node:assert/strict';
import { isTransientPgConnectionError, withTransientDbRetry } from './dbRetry';

test('isTransientPgConnectionError detects dropped socket and scale-to-zero errors across cause chain', () => {
  const root = new Error('Connection terminated unexpectedly');
  const drizzleErr = new Error('Failed query: select ... from "survey_responses"', {
    cause: root,
  });
  const wrapper = new Error('Failed to load questionnaire responses.', {
    cause: drizzleErr,
  });

  assert.equal(isTransientPgConnectionError(root), true);
  assert.equal(isTransientPgConnectionError(wrapper), true);
  assert.equal(isTransientPgConnectionError(Object.assign(new Error('admin'), { code: '57P01' })), true);
  assert.equal(isTransientPgConnectionError(Object.assign(new Error('reset'), { code: 'ECONNRESET' })), true);
});

test('isTransientPgConnectionError never flags schema, auth, or constraint errors', () => {
  const schemaErr = Object.assign(new Error('column "foo" does not exist'), { code: '42703' });
  const uniqueErr = Object.assign(new Error('duplicate key value violates unique constraint'), {
    code: '23505',
  });
  const authErr = Object.assign(new Error('password authentication failed'), { code: '28P01' });

  assert.equal(isTransientPgConnectionError(schemaErr), false);
  assert.equal(isTransientPgConnectionError(uniqueErr), false);
  assert.equal(isTransientPgConnectionError(authErr), false);
});

test('withTransientDbRetry recovers once after a transient error using >=500ms backoff and never loops', async () => {
  let calls = 0;
  const delays: number[] = [];

  const result = await withTransientDbRetry(
    async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error('Failed to load questionnaire responses.', {
          cause: new Error('Connection terminated unexpectedly'),
        });
      }
      return 'ok';
    },
    {
      maxAttempts: 2,
      baseDelayMs: 600,
      sleep: async (ms) => {
        delays.push(ms);
      },
    },
  );

  assert.equal(result, 'ok');
  assert.equal(calls, 2);
  assert.equal(delays.length, 1);
  assert.ok(delays[0] >= 600 && delays[0] < 800);
});

test('withTransientDbRetry does not retry non-transient database errors', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      withTransientDbRetry(
        async () => {
          calls += 1;
          throw Object.assign(new Error('relation does not exist'), { code: '42P01' });
        },
        {
          maxAttempts: 3,
          baseDelayMs: 500,
          sleep: async () => {},
        },
      ),
    /relation does not exist/,
  );
  assert.equal(calls, 1);
});
