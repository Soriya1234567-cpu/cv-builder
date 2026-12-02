import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { enMessages } from './en';
import { kmMessages } from './km';

function collectKeys(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(path, value);
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [childPath, childVal] of collectKeys(value as Record<string, unknown>, path)) {
        out.set(childPath, childVal);
      }
    }
  }
  return out;
}

describe('web EN/KM i18n parity', () => {
  it('has identical keys and non-empty strings across enMessages and kmMessages', () => {
    const enMap = collectKeys(enMessages as unknown as Record<string, unknown>);
    const kmMap = collectKeys(kmMessages as unknown as Record<string, unknown>);

    assert.deepEqual([...enMap.keys()].sort(), [...kmMap.keys()].sort());
    for (const [key, val] of enMap) {
      assert.ok(val.trim().length > 0, `Empty EN string at ${key}`);
    }
    for (const [key, val] of kmMap) {
      assert.ok(val.trim().length > 0, `Empty KM string at ${key}`);
    }
  });
});
