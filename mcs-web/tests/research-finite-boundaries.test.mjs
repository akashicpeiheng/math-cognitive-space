import test from 'node:test';
import assert from 'node:assert/strict';
import { CODES } from '../shared/errors.mjs';
import {
  checkStructure, evaluateFormula, evaluateFormulaWithWitness, findCounterexample,
  getModel, GROUP_AXIOMS, modelSummary, validateModel,
} from '../core/formal/finite.mjs';

const model = getModel('finite:z5-units');
const x = ['v', 'x', 'G'];
const f = ['v', 'x', 'G -> G'];
const c = name => ['c', name];
const app = (fn, arg) => ['app', fn, arg];
const eq = (a, b) => ['eq', a, b];
const unitLaw = ['all', x, eq(app(app(c('mul'), x), c('e')), x)];

function assertUnusable(candidate, table, sig, reason) {
  const result = findCounterexample(candidate, [table], sig);
  assert.equal(result.status, 'undecided');
  assert.equal(result.found, false);
  assert.equal(result.model, null);
  assert.deepEqual(result.refutations, []);
  const [entry] = result.checked;
  assert.equal(entry.usable, false);
  assert.equal(entry.goal, null);
  assert.match(entry.reason, reason);
  return entry;
}

test('同 ID 改一格可本地验算，但不能冒用预置模型给出反例', () => {
  const changed = structuredClone(model);
  changed.ops.mul.table[0][0] = '2';
  assert.deepEqual(validateModel(changed), []);
  const local = evaluateFormulaWithWitness(unitLaw, changed);
  assert.equal(local.value, false);
  assert.deepEqual(local.witnessSummary.assignment, { x: '1' });
  assert.equal(local.registered, false);
  assert.equal(checkStructure(changed, unitLaw).model.registered, false);
  assert.equal(modelSummary(changed).registered, false);

  for (const allowUnregistered of [false, true]) {
    const entry = assertUnusable({ goal: unitLaw }, changed, { allowUnregistered }, /登记/);
    assert.equal(entry.registered, false);
  }
  const failed = assertUnusable({ background: GROUP_AXIOMS, goal: unitLaw }, changed, {}, /背景不成立/);
  assert.equal(failed.background.holds, false);
  const custom = { ...changed, id: 'local:changed' };
  const result = findCounterexample({ goal: unitLaw }, [custom], { allowUnregistered: true });
  assert.equal(result.status, 'refuted');
  assert.equal(result.model, custom.id);
  assert.equal(result.checked[0].registered, false);
  assert.equal(evaluateFormula(unitLaw, model), true);
});

test('登记逐项匹配载体、常元和全部运算，允许等价类型写法和展示字段变化', () => {
  for (const change of [
    m => { m.elements.reverse(); },
    m => { m.consts.e = '2'; },
    m => { m.ops.inv.table[1] = '1'; },
    m => { m.ops.inv = m.ops.mul; },
    m => { delete m.ops.inv; },
    m => { m.ops.other = m.ops.mul; },
    m => { m.consts.other = '1'; },
  ]) {
    const copy = structuredClone(model);
    change(copy);
    assert.deepEqual(validateModel(copy), []);
    assert.equal(modelSummary(copy).registered, false);
    assert.equal(assertUnusable({ goal: ['false'] }, copy, {}, /登记/).registered, false);
  }
  const copy = structuredClone(model);
  copy.label = '副本';
  copy.ops.mul.type = ['->', 'G', ['->', 'G', 'G']];
  const result = findCounterexample({ goal: unitLaw }, [copy, model.id]);
  assert.equal(result.status, 'undecided');
  assert.ok(result.checked.every(entry => entry.registered && entry.usable && entry.goal.holds));
  assert.equal(checkStructure(copy, GROUP_AXIOMS).model.registered, true);
  assert.equal(modelSummary(copy).registered, true);
});

test('量词绑定与出现位置异型，在短路分支、λ 体和 lift 实参中也拒绝', () => {
  const abstraction = ['lam', 'G', f];
  const lifted = ['lift', ['lam', 'G', ['v', 'p', 'G -> G']], [f]];
  for (const body of [eq(f, f), eq(abstraction, abstraction), eq(lifted, lifted),
    ['imp', ['false'], eq(f, f)], ['ex', ['v', 'y', 'G'], eq(f, f)]]) {
    for (const quantifier of ['all', 'ex']) {
      const bad = [quantifier, x, body];
      assert.throws(() => evaluateFormula(bad, model), { code: CODES.BAD_REQUEST, message: /类型/ });
      assert.throws(() => checkStructure(model, bad), { code: CODES.BAD_REQUEST });
      assertUnusable({ assumptions: [bad], goal: ['false'] }, model, {}, /类型/);
      assertUnusable({ background: [bad], goal: ['false'] }, model, {}, /类型/);
      assertUnusable({ goal: ['and', ['false'], bad] }, model, {}, /类型/);
    }
  }
  const other = ['v', 'x', 'H'];
  assert.throws(() => evaluateFormula(['all', x, eq(other, other)], model, { bases: ['G', 'H'] }), /量词绑定/);
  assert.throws(() => evaluateFormula(['all', ['v', '', 'G'], ['true']], model), /变量名/);
});

test('合法遮蔽和 lift 局部参数独立于外层量词，抽象不能捕获通道外的绑定序号', () => {
  const lifted = ['lift', ['lam', 'G', app(f, ['b', 0, 'G'])], [c('inv')]];
  assert.equal(evaluateFormula(['all', x, eq(lifted, c('inv'))], model), true);
  const nested = ['all', x, ['and', ['ex', x, eq(x, c('e'))], eq(x, c('e'))]];
  assert.equal(evaluateFormula(nested, model), false);
  const escaped = ['lam', 'G', ['lift', ['lam', 'G', ['b', 1, 'G']], []]];
  assert.throws(() => evaluateFormula(eq(escaped, escaped), model), { code: CODES.BAD_REQUEST });
  const invalidIndex = ['lam', 'G', ['b', '0', 'G']];
  assert.throws(() => evaluateFormula(eq(invalidIndex, invalidIndex), model), /序号/);
  const missingArg = ['lift', ['lam', 'G', x], Array(1)];
  assert.throws(() => evaluateFormula(['imp', ['false'], eq(missingArg, missingArg)], model), /规范项树/);
});

test('外部签名不能改写运算或常元类型，兼容类型树和元素记号', () => {
  const y = ['v', 'y', 'G'];
  const goal = ['all', x, ['all', y, eq(app(c('mul'), x), app(c('mul'), y))]];
  for (const constants of [{ mul: 'G -> G' }, { inv: 'G' }, { e: ['->', 'G', 'G'] },
    { mul: ['->', 'G', ['->', 'G', 'H']] }]) {
    const sig = { bases: ['G', 'H'], constants };
    assert.throws(() => evaluateFormula(['true'], model, sig), { code: CODES.BAD_REQUEST, message: /类型/ });
    assert.throws(() => checkStructure(model, unitLaw, sig), { code: CODES.BAD_REQUEST });
    assertUnusable({ goal }, model, sig, /类型/);
  }
  const sig = { constants: { mul: ['->', 'G', ['->', 'G', 'G']], e: 'G', '1': 'G' } };
  assert.equal(evaluateFormula(['and', unitLaw, eq(c('1'), c('e'))], model, sig), true);
});
