'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'two-sum',
  inputKind: 'numbers-target',
  structures: ['ARRAY', 'HASHMAP'],
  description: 'Find a pair in one pass by storing values already seen in a hash map.',
  sampleInput: '{"numbers":[2,7,11,15],"target":9}',

  parse(raw) {
    const input = parseJson(raw, 'Input');
    if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.numbers) || input.numbers.some((value) => !Number.isInteger(value)) || !Number.isInteger(input.target)) throw new DsError('Use { "numbers": [integers], "target": integer }.');
    if (input.numbers.length < 2 || input.numbers.length > 20) throw new DsError('Use 2-20 numbers in the guided demo.');
    return { numbers: input.numbers, target: input.target };
  },

  isFlawed(code) {
    return !/target\s*-\s*numbers\s*\[\s*i\s*\]/.test(String(code || ''));
  },

  run({ numbers, target }, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(n)', algorithm: 'one-pass hash map', layout: 'row' });
    const seen = new Map();
    const showSeen = (highlight = null) => [...seen].map(([value, index]) => ({ key: value, value: index, mark: value === highlight ? 'found' : undefined }));
    tb.panel('numbers', 'ARRAY', { title: 'numbers', values: numbers, pointers: {}, marks: {} });
    tb.panel('seen', 'HASHMAP', { title: 'seen value -> index', entries: [] });
    tb.step(3, 'START', `Find two values that sum to ${target}.`, { target });

    for (let i = 0; i < numbers.length; i += 1) {
      const correctNeed = target - numbers[i]; const lookup = flawed ? numbers[i] : correctNeed;
      tb.update('numbers', { pointers: { i }, marks: { [i]: 'current' } });
      tb.update('seen', { entries: showSeen() });
      tb.step(6, 'LOOKUP', `At index ${i}, look for ${lookup} in the values already seen.`, { i, value: numbers[i], need: correctNeed, lookup });
      if (seen.has(lookup)) {
        const previousIndex = seen.get(lookup); const answer = [previousIndex, i];
        tb.update('numbers', { pointers: { i, j: previousIndex }, marks: { [i]: 'found', [previousIndex]: 'found' } });
        tb.update('seen', { entries: showSeen(lookup) });
        tb.step(8, 'FOUND', `The matching value is at index ${previousIndex}; return [${answer.join(', ')}].`, { i, j: previousIndex, answer });
        return tb.trace({ result: answer });
      }
      seen.set(numbers[i], i);
      tb.update('seen', { entries: showSeen().map((entry, index, entries) => index === entries.length - 1 ? { ...entry, mark: 'inserted' } : entry) });
      tb.step(10, 'STORE', `No match yet; store ${numbers[i]} at index ${i}.`, { i, value: numbers[i] }, { changed: ['seen'] });
    }
    tb.step(12, 'NOT_FOUND', 'No pair adds up to the target.', { result: [] });
    return tb.trace({ result: [] });
  }
};