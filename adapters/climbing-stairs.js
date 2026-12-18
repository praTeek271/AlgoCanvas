'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'climbing-stairs',
  inputKind: 'positive-integer',
  structures: ['ARRAY'],
  description: 'Compute the recurrence with two rolling values.',
  sampleInput: '{"n":5}',

  parse(raw) {
    const n = parseJson(raw, 'Input')?.n;
    if (!Number.isInteger(n) || n < 1 || n > 25) throw new DsError('Use { "n": integer } with 1 <= n <= 25.');
    return n;
  },

  isFlawed(code) {
    return !/prev2\s*=\s*prev1\s*;/.test(String(code || ''));
  },

  run(n, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(1)', algorithm: 'rolling dynamic programming' });
    const ways = Array(n + 1).fill('?');
    ways[0] = 1; ways[1] = 1;
    const view = (step = null) => {
      const marks = {};
      ways.forEach((value, index) => { if (value !== '?') marks[index] = index === step ? 'current' : 'done'; });
      tb.update('ways', { values: [...ways], pointers: { step, previous: step === null || step < 1 ? null : step - 1, previousTwo: step === null || step < 2 ? null : step - 2 }, marks });
    };
    tb.panel('ways', 'ARRAY', { title: 'ways to reach each step', values: ways, pointers: {}, marks: {} });
    view(1);
    tb.step(4, 'BASE_CASES', 'There is one way to stay at step 0 and one way to reach step 1.', { n, ways: [...ways] }, { stat: { label: 'STEP', value: 1 } });
    let previousTwo = 1; let previous = 1;
    for (let step = 2; step <= n; step += 1) {
      const current = previous + previousTwo; ways[step] = current; view(step);
      tb.step(7, 'ADD_WAYS', `ways[${step}] = ways[${step - 1}] + ways[${step - 2}] = ${current}.`, { step, previous, previousTwo, current }, { stat: { label: 'STEP', value: step } });
      previousTwo = flawed ? current : previous;
      previous = current;
      view(step);
      tb.step(9, 'ROLL_FORWARD', 'Keep only the two values needed for the next recurrence.', { step, previous, previousTwo }, { stat: { label: 'STEP', value: step } });
    }
    tb.step(12, 'COMPLETE', `There are ${ways[n]} ways to reach step ${n}.`, { n, result: ways[n] }, { stat: { label: 'WAYS', value: ways[n] } });
    return tb.trace({ result: ways[n] });
  }
};