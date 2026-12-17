import assert from 'node:assert/strict';
import test from 'node:test';
import { interpret, reportRows } from './interpret.js';

test('reports verified successful installation as installed when error is null', () => {
  const result = interpret({
    success: true,
    data: {
      status: 'completed',
      result: {
        report: {
          installation_results: {
            postman: {
              installation: { success: true, output: null, error: null, attempts: 1 },
              verification: { installed: true, version: '12.41.3' },
            },
          },
        },
      },
    },
  });

  assert.equal(reportRows(result)[0].outcome, 'Installed');
});

test('reports failed verification as failed even when the installer command succeeded', () => {
  const result = interpret({
    data: {
      result: {
        report: {
          installation_results: {
            postman: {
              installation: { success: true, error: null },
              verification: { installed: false },
            },
          },
        },
      },
    },
  });

  assert.equal(reportRows(result)[0].outcome, 'Failed');
});
