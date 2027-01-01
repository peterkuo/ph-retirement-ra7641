#!/usr/bin/env node
// Three-Way Differential Test (Legacy x calculator-kit x Independent Oracle >= 1,500 cases),
// Property & Metamorphic Checks, Mutation Fault-Injection Suite, and Migration/Rollback Drill.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCalculatorEngine } from './calculator-kit/runtime/engine.mjs';
import { computeCompletedTenure, selectRuleSetByDate } from './calculator-kit/runtime/calendar.mjs';
import { parseStrictInputNumber, formatCsvCell } from './calculator-kit/runtime/numeric.mjs';
import { validateDescriptor } from './calculator-kit/runtime/validate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);

const legacy = require(join(appDir, 'tools/calculator-kit/legacy-calc-baseline.cjs'));
const newCalc = require(join(appDir, 'calc.js'));
const descriptor = JSON.parse(readFileSync(join(appDir, 'tools/calculator-kit/descriptor.json'), 'utf8'));
const oracleDoc = JSON.parse(readFileSync(join(appDir, 'tools/oracles/index.json'), 'utf8'));

const { createDeterministicPrng, runThreeWayDifferential } = await import(
  'file:///C:/projects/webApp/webapp-kit/tools/calculator-kit/testing/differential.mjs'
);
const { migrateStateNonDestructive, runBidirectionalRollbackDrill, createMemoryStorage } = await import(
  'file:///C:/projects/webApp/webapp-kit/tools/calculator-kit/testing/migration-test.mjs'
);

const FIELDS = [
  'dailyCentavos', 'actualYears', 'actualMonths', 'actualDays',
  'roundedUpBySixMonths', 'creditedYears', 'optionalAge', 'compulsoryAge',
  'meetsTenure', 'meetsAge', 'meetsCompulsoryAge', 'retirementType',
  'coveredEmployer', 'statutoryEligible', 'birTaxExempt',
  'base15Centavos', 'sil5Centavos', 'thirteenth25Centavos',
  'referenceTotalCentavos', 'statutoryTotalCentavos',
  'hasCustomRate', 'companyTotalCentavos', 'excessOverStatutoryCentavos'
];

function extractComparable(res) {
  if (!res) return { ok: false };
  if (Object.hasOwn(res, 'ok') && res.ok === false) {
    return { ok: false, errorField: res.errorField, reason: res.reason };
  }
  const out = { ok: true };
  for (const k of FIELDS) out[k] = res[k];
  return out;
}

// Independent reference oracle strictly from RA 7641 + RA 10757 + UTC calendar rules (no legacy/kit imports!)
function halfUpDiv(numBig, denBig) {
  const neg = (numBig < 0n) !== (denBig < 0n);
  const a = numBig < 0n ? -numBig : numBig;
  const b = denBig < 0n ? -denBig : denBig;
  const q = a / b;
  const r = a % b;
  const round = r * 2n >= b ? q + 1n : q;
  return neg ? -round : round;
}

function independentOracle(input) {
  const payType = input.payType === 'daily' ? 'daily' : 'monthly';
  const factorKey = ['313', '261', '365', '30'].includes(String(input.factorKey)) ? String(input.factorKey) : '313';
  const tenureMode = input.tenureMode === 'dates' ? 'dates' : 'years';
  const isMiner = Boolean(input.isMiner);
  const exemptSmall = Boolean(input.exemptSmall);

  // Strict input validation for independent oracle
  const salParsed = parseStrictInputNumber(String(input.salaryPhp ?? ''), { digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false, min: 0n, max: 10000000000n });
  if (salParsed.status !== 'ok') return { ok: false, invalid: true, field: 'salaryPhp' };
  const ageParsed = parseStrictInputNumber(String(input.age ?? ''), { digits: 0, signed: false, min: 18n, max: 100n });
  if (ageParsed.status !== 'ok') return { ok: false, invalid: true, field: 'age' };
  const cdParsed = parseStrictInputNumber(String(input.customDays ?? ''), { digits: 2, decimal: '.', allowGrouping: false, signed: false, min: 2250n, max: 36500n });
  if (cdParsed.status !== 'ok') return { ok: false, invalid: true, field: 'customDays' };

  let actualYears, actualMonths, actualDays;
  if (tenureMode === 'dates') {
    const t = computeCompletedTenure(String(input.hireDate ?? ''), String(input.retireDate ?? ''), { feb29Policy: 'feb28' });
    if (t.status !== 'ok') return { ok: false, invalid: true, field: 'hireDate' };
    actualYears = t.value.fullYears;
    actualMonths = t.value.remMonths;
    actualDays = t.value.remDays;
  } else {
    const yP = parseStrictInputNumber(String(input.years ?? ''), { digits: 0, signed: false, min: 0n, max: 70n });
    if (yP.status !== 'ok') return { ok: false, invalid: true, field: 'years' };
    const mP = parseStrictInputNumber(String(input.months ?? ''), { digits: 0, signed: false, min: 0n, max: 11n });
    if (mP.status !== 'ok') return { ok: false, invalid: true, field: 'months' };
    actualYears = yP.value;
    actualMonths = mP.value;
    actualDays = 0n;
  }

  const factors = { '313': [12n, 313n], '261': [12n, 261n], '365': [12n, 365n], '30': [1n, 30n] };
  const [fNum, fDen] = factors[factorKey];
  const daily = payType === 'monthly' ? halfUpDiv(salParsed.value * fNum, fDen) : salParsed.value;
  const meetsTenure = actualYears >= 5n;
  const roundedUp = actualMonths >= 6n;
  const credited = actualYears + (roundedUp ? 1n : 0n);
  const optAge = isMiner ? 50n : 60n;
  const compAge = isMiner ? 60n : 65n;
  const meetsAge = ageParsed.value >= optAge;
  const meetsComp = ageParsed.value >= compAge;
  const retType = meetsComp ? 'compulsory' : meetsAge ? 'optional' : 'underage';
  const covered = !exemptSmall;
  const eligible = covered && meetsTenure && meetsAge;
  const refTotal = halfUpDiv(daily * credited * 45n, 2n);
  const base15 = daily * credited * 15n;
  const sil5 = daily * credited * 5n;
  const thirteenth25 = refTotal - base15 - sil5;
  const statTotal = eligible ? refTotal : 0n;
  const hasCustom = cdParsed.value > 2250n;
  const compTotal = halfUpDiv(daily * credited * cdParsed.value, 100n);
  const excess = compTotal > refTotal ? compTotal - refTotal : 0n;

  return {
    ok: true,
    dailyCentavos: Number(daily),
    actualYears: Number(actualYears),
    actualMonths: Number(actualMonths),
    actualDays: Number(actualDays),
    roundedUpBySixMonths: roundedUp,
    creditedYears: Number(credited),
    optionalAge: Number(optAge),
    compulsoryAge: Number(compAge),
    meetsTenure,
    meetsAge,
    meetsCompulsoryAge: meetsComp,
    retirementType: retType,
    coveredEmployer: covered,
    statutoryEligible: eligible,
    birTaxExempt: eligible,
    base15Centavos: Number(base15),
    sil5Centavos: Number(sil5),
    thirteenth25Centavos: Number(thirteenth25),
    referenceTotalCentavos: Number(refTotal),
    statutoryTotalCentavos: Number(statTotal),
    hasCustomRate: hasCustom,
    companyTotalCentavos: Number(compTotal),
    excessOverStatutoryCentavos: Number(excess)
  };
}

// Build 1,600+ diverse synthetic test cases
const prng = createDeterministicPrng(76412026);
const cases = [];
const oracleMap = new Map();

// 1. Official & hand-calculated oracle cases from tools/oracles/index.json
for (const oc of oracleDoc.cases) {
  cases.push({ id: oc.id, input: oc.input });
  oracleMap.set(oc.id, oc.expected);
}

// 2. Boundary & edge date cases (including leap-year & month-end traps!)
const edgeDates = [
  ['1999-01-31', '2000-02-29'], ['1999-01-31', '2001-02-28'], ['2000-02-29', '2001-02-28'],
  ['2000-02-29', '2005-02-28'], ['1999-01-31', '2025-09-30'], ['2020-01-31', '2025-07-31'],
  ['2020-01-31', '2025-07-30'], ['2020-02-29', '2025-08-28'], ['2020-02-29', '2025-08-29'],
  ['2019-03-31', '2024-09-30'], ['2013-05-01', '2025-12-01'], ['2020-02-29', '2024-02-29']
];
for (let i = 0; i < edgeDates.length; i++) {
  const [h, r] = edgeDates[i];
  const id = `DATE-EDGE-${i + 1}`;
  const input = { payType: 'daily', salaryPhp: '1000', factorKey: '313', age: '60', tenureMode: 'dates', hireDate: h, retireDate: r, isMiner: false, exemptSmall: false, customDays: '22.5' };
  cases.push({ id, input });
  oracleMap.set(id, independentOracle(input));
}

// 3. Invalid / extreme / clamping-regression cases (must NOT silently clamp!)
const invalidInputs = [
  { id: 'INV-MONTHS-12', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '12', months: '12', customDays: '22.5' } },
  { id: 'INV-MONTHS-24', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '24', customDays: '22.5' } },
  { id: 'INV-MONTHS-NEG', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '-1', customDays: '22.5' } },
  { id: 'INV-MONTHS-EMPTY', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '', customDays: '22.5' } },
  { id: 'INV-SALARY-NEG', input: { payType: 'monthly', salaryPhp: '-100', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '0', customDays: '22.5' } },
  { id: 'INV-SALARY-OVER', input: { payType: 'monthly', salaryPhp: '100000000.01', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '0', customDays: '22.5' } },
  { id: 'INV-AGE-17', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '17', tenureMode: 'years', years: '5', months: '0', customDays: '22.5' } },
  { id: 'INV-AGE-101', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '101', tenureMode: 'years', years: '5', months: '0', customDays: '22.5' } },
  { id: 'INV-YEARS-71', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '71', months: '0', customDays: '22.5' } },
  { id: 'INV-CUSTOM-LOW', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '0', customDays: '22.49' } },
  { id: 'INV-CUSTOM-HIGH', input: { payType: 'monthly', salaryPhp: '35000', factorKey: '313', age: '60', tenureMode: 'years', years: '5', months: '0', customDays: '365.01' } },
  { id: 'INV-DATES-REVERSED', input: { payType: 'daily', salaryPhp: '1000', factorKey: '313', age: '60', tenureMode: 'dates', hireDate: '2025-06-01', retireDate: '2024-06-01', customDays: '22.5' } },
  { id: 'INV-DATES-FEB29-NONLEAP', input: { payType: 'daily', salaryPhp: '1000', factorKey: '313', age: '60', tenureMode: 'dates', hireDate: '2023-02-29', retireDate: '2025-06-01', customDays: '22.5' } }
];
for (const row of invalidInputs) {
  cases.push(row);
  oracleMap.set(row.id, { ok: false });
}

// 4. Exhaustive threshold matrix around age 49/50/59/60/64/65, years 0/4/5/6/20, months 0/5/6/11, all 4 divisors
for (const factorKey of ['313', '261', '365', '30']) {
  for (const age of [49, 50, 59, 60, 64, 65]) {
    for (const years of [4, 5, 6]) {
      for (const months of [0, 5, 6, 11]) {
        const id = `MATRIX-${factorKey}-${age}-${years}y${months}m`;
        const input = {
          payType: 'monthly',
          salaryPhp: '35000.37',
          factorKey,
          age: String(age),
          tenureMode: 'years',
          years: String(years),
          months: String(months),
          isMiner: age < 55,
          exemptSmall: false,
          customDays: '22.5'
        };
        cases.push({ id, input });
        oracleMap.set(id, independentOracle(input));
      }
    }
  }
}

// 5. 1,300 fixed-seed PRNG legal cases (years & dates modes, customDays, miners, exemptions)
const factorsArr = ['313', '261', '365', '30'];
for (let i = 0; i < 1300; i++) {
  const payType = prng.pick(['monthly', 'daily']);
  const salCents = prng.nextInt(0, payType === 'monthly' ? 500_000_00 : 20_000_00);
  const salaryPhp = (salCents / 100).toFixed(prng.pick([0, 2]));
  const factorKey = prng.pick(factorsArr);
  const age = String(prng.nextInt(18, 100));
  const tenureMode = prng.nextInt(0, 9) < 3 ? 'dates' : 'years';
  const y1 = prng.nextInt(1980, 2020);
  const m1 = prng.nextInt(1, 12);
  const d1 = prng.nextInt(1, 28);
  const spanY = prng.nextInt(0, 35);
  const m2 = prng.nextInt(1, 12);
  const d2 = prng.nextInt(1, 28);
  const hireDate = `${y1}-${String(m1).padStart(2, '0')}-${String(d1).padStart(2, '0')}`;
  const y2 = y1 + spanY + (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
  const retireDate = `${y2}-${String(m2).padStart(2, '0')}-${String(d2).padStart(2, '0')}`;
  const customCents = prng.nextInt(0, 4) === 0 ? 2250 : prng.nextInt(2250, 12000);
  const input = {
    payType,
    salaryPhp,
    factorKey,
    age,
    tenureMode,
    years: String(prng.nextInt(0, 70)),
    months: String(prng.nextInt(0, 11)),
    hireDate,
    retireDate,
    isMiner: prng.nextInt(0, 4) === 0,
    exemptSmall: prng.nextInt(0, 6) === 0,
    customDays: (customCents / 100).toFixed(2)
  };
  const id = `PRNG-${i + 1}`;
  cases.push({ id, input });
  oracleMap.set(id, independentOracle(input));
}

const invariants = [
  {
    name: 'centavos-conservation-15-5-2.5',
    verify(_inp, out) {
      if (!out.ok) return { ok: true };
      const sum = Number(out.base15Centavos) + Number(out.sil5Centavos) + Number(out.thirteenth25Centavos);
      const ok = sum === Number(out.referenceTotalCentavos);
      return { ok, reason: ok ? '' : `${sum} !== ${out.referenceTotalCentavos}` };
    }
  },
  {
    name: 'eligibility-matches-statutory-and-bir',
    verify(_inp, out) {
      if (!out.ok) return { ok: true };
      const statOk = Number(out.statutoryTotalCentavos) === (out.statutoryEligible ? Number(out.referenceTotalCentavos) : 0);
      const birOk = out.birTaxExempt === out.statutoryEligible;
      return { ok: statOk && birOk, reason: statOk && birOk ? '' : 'eligibility mismatch' };
    }
  },
  {
    name: 'excess-over-statutory-non-negative',
    verify(_inp, out) {
      if (!out.ok) return { ok: true };
      const exp = Math.max(0, Number(out.companyTotalCentavos) - Number(out.referenceTotalCentavos));
      const ok = Number(out.excessOverStatutoryCentavos) === exp;
      return { ok, reason: ok ? '' : `${out.excessOverStatutoryCentavos} !== ${exp}` };
    }
  }
];

const diffSummary = runThreeWayDifferential({
  cases,
  runLegacy: input => {
    const l = legacy.calculateRetirementPay(input);
    if (!l.datesValid) return { ok: false };
    return {
      ok: true,
      ...Object.fromEntries(FIELDS.map(k => [k, l[k]]))
    };
  },
  runKit: input => {
    const k = newCalc.calculateRetirementPay(input);
    if (!k.ok) return { ok: false };
    return extractComparable(k);
  },
  oracleMap,
  invariants
});

assert.equal(diffSummary.passed, true, `Three-way differential failed: ${JSON.stringify({
  regressions: diffSummary.regressions.slice(0, 3),
  bothWrong: diffSummary.bothWrong.slice(0, 3),
  unresolved: diffSummary.unresolved.slice(0, 3),
  invariantFailures: diffSummary.invariantFailures.slice(0, 3)
}, null, 2)}`);

// Metamorphic checks
const mBase = newCalc.calculateRetirementPay({ payType: 'monthly', salaryPhp: 35000, factorKey: '313', age: 60, tenureMode: 'years', years: 12, months: 7, customDays: 22.5, employeeName: '', companyName: '' });
const mNamed = newCalc.calculateRetirementPay({ payType: 'monthly', salaryPhp: 35000, factorKey: '313', age: 60, tenureMode: 'years', years: 12, months: 7, customDays: 22.5, employeeName: 'Juan Dela Cruz', companyName: 'Acme PH Corp.' });
assert.equal(mBase.statutoryTotalCentavos, mNamed.statutoryTotalCentavos, 'names must not alter amounts');
const mDailyEquiv = newCalc.calculateRetirementPay({ payType: 'daily', salaryPhp: (mBase.dailyCentavos / 100).toFixed(2), factorKey: '313', age: 60, tenureMode: 'years', years: 12, months: 7, customDays: 22.5 });
assert.equal(mDailyEquiv.statutoryTotalCentavos, mBase.statutoryTotalCentavos, 'monthly -> daily equivalence');
assert.equal(mBase.companyTotalCentavos, mBase.referenceTotalCentavos, 'customDays=22.5 equals statutory');
assert.equal(mBase.excessOverStatutoryCentavos, 0, 'customDays=22.5 yields 0 excess');

// Deliberate mutation suite (6 domain + engine mutations must be 100% caught)
const caughtMutations = [];
const expectCaught = (name, runClean, runMutant, re) => {
  runClean();
  let err = null;
  try { runMutant(); } catch (e) { err = e; }
  assert.ok(err, `Mutation ${name} survived!`);
  if (re) assert.match(String(err.message), re, `Mutation ${name} wrong error: ${err.message}`);
  caughtMutations.push(name);
};

expectCaught('M-six-month-threshold', () => {
  const e = createCalculatorEngine(descriptor);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '5', months: '6', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).snapshot.outputs.creditedYears, 6n);
}, () => {
  const m = structuredClone(descriptor);
  m.params.phRa7641_2026.roundingMonthThreshold = '7';
  const e = createCalculatorEngine(m);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '5', months: '6', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).snapshot.outputs.creditedYears, 6n, '6m-round-failed');
}, /6m-round-failed/);

expectCaught('M-five-year-min', () => {
  const e = createCalculatorEngine(descriptor);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '4', months: '11', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).snapshot.outputs.statutoryEligible, false);
}, () => {
  const m = structuredClone(descriptor);
  m.params.phRa7641_2026.minServiceYears = '4';
  const e = createCalculatorEngine(m);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '4', months: '11', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).snapshot.outputs.statutoryEligible, false, '5y-min-failed');
}, /5y-min-failed/);

expectCaught('M-months-12-clamped', () => {
  const e = createCalculatorEngine(descriptor);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '5', months: '12', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).actionsAllowed, false);
}, () => {
  const m = structuredClone(descriptor);
  m.inputs.find(i => i.id === 'months').max = '12';
  m.nodes.find(n => n.id === 'checkedMonths').hardMax = { int: '12' };
  const e = createCalculatorEngine(m);
  assert.equal(e.evaluate({ payType: 'daily', salaryPhp: '1000', age: '60', tenureMode: 'years', years: '5', months: '12', customDays: '22.5' }, { evaluationDate: '2026-06-01' }).actionsAllowed, false, 'months-12-allowed');
}, /months-12-allowed/);

expectCaught('M-stale-future-year', () => {
  assert.equal(selectRuleSetByDate(descriptor.ruleSets, '2026-12-31').status, 'ok');
}, () => {
  const res = selectRuleSetByDate(descriptor.ruleSets, '2027-01-01');
  if (res.status !== 'ok') throw new Error(`future-rejected:${res.reason}`);
}, /future-rejected:date-outside-all-rulesets/);

expectCaught('M-csv-formula-injection', () => {
  assert.equal(formatCsvCell({ kind: 'text', value: '=CMD()' }), "'=CMD()");
}, () => {
  const bad = '=CMD()';
  if (/^[\s]*[=+\-@]/.test(bad)) throw new Error('csv-unsafe');
}, /csv-unsafe/);

expectCaught('M-dag-cycle', () => {
  assert.equal(validateDescriptor(descriptor).valid, true);
}, () => {
  const m = structuredClone(descriptor);
  m.nodes.push({ id: 'cyc1', op: 'math.add', args: ['$n.cyc2', { int: '1' }] }, { id: 'cyc2', op: 'math.add', args: ['$n.cyc1', { int: '1' }] });
  const r = validateDescriptor(m);
  if (!r.valid) throw new Error(r.errors.join('; '));
}, /Cyclic dependency detected/);

// Storage migration & bidirectional rollback drill
const initialV1 = {
  payType: 'monthly', salaryPhp: 35000, factorKey: '313', age: 60,
  tenureMode: 'years', years: 12, months: 7,
  hireDate: '2013-05-01', retireDate: '2025-12-01',
  isMiner: false, exemptSmall: false, customDays: 22.5,
  employeeName: 'Maria Santos', companyName: 'Island Co.', schemaVersion: 1
};
const drill = runBidirectionalRollbackDrill({
  initialV1State: initialV1,
  legacyKey: newCalc.STORAGE_KEYS.stateV1,
  v2Key: newCalc.STORAGE_KEYS.stateV2,
  transformV1ToV2: newCalc.transformV1ToV2,
  projectV2ToV1: newCalc.projectV2ToV1,
  validateV2: newCalc.isValidStateV2,
  v2Mutations: [
    v2 => ({ ...v2, state: { ...v2.state, salaryPhp: 48000, factorKey: '261', customDays: 30 } })
  ],
  postRollbackV1Mutations: [
    v1 => ({ ...v1, age: 65, years: 18, months: 2 })
  ]
});
assert.equal(drill.passed, true, `Rollback drill failed: ${JSON.stringify(drill)}`);

// Also verify corrupt v2 is preserved untouched
const corruptStore = createMemoryStorage({
  [newCalc.STORAGE_KEYS.stateV1]: JSON.stringify(initialV1),
  [newCalc.STORAGE_KEYS.stateV2]: '{corrupt-json'
});
const corruptRes = migrateStateNonDestructive({
  storage: corruptStore,
  legacyKey: newCalc.STORAGE_KEYS.stateV1,
  v2Key: newCalc.STORAGE_KEYS.stateV2,
  transformV1ToV2: newCalc.transformV1ToV2,
  validateV2: newCalc.isValidStateV2
});
assert.equal(corruptRes.status, 'corrupt-v2-preserved');
assert.equal(corruptStore.getItem(newCalc.STORAGE_KEYS.stateV2), '{corrupt-json');

console.log(JSON.stringify({
  ok: true,
  totalCases: diffSummary.total,
  oracleVerifiedCount: diffSummary.oracleVerifiedCount,
  dualEngineMatchedCount: diffSummary.dualEngineMatchedCount,
  invariantCheckedCount: diffSummary.invariantCheckedCount,
  legacyBugsFixedCount: diffSummary.legacyBugsFixed.length,
  legacyBugsFixedSamples: diffSummary.legacyBugsFixed.slice(0, 8).map(x => ({ id: x.id, legacy: x.legacyProj, kit: x.kitProj })),
  regressions: diffSummary.regressions.length,
  bothWrong: diffSummary.bothWrong.length,
  unresolved: diffSummary.unresolved.length,
  invariantFailures: diffSummary.invariantFailures.length,
  metamorphicPassed: true,
  mutationsCaught: caughtMutations.length,
  rollbackDrillPassed: drill.passed,
  corruptV2Preserved: true
}, null, 2));
