/* Thin single-engine calc.js backed by CalculatorKit + CalculatorDescriptor (R236).
 * Source of truth: tools/calculator-kit/descriptor.json -> calc-descriptor.js + calc-kit.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.phRetirementRa7641Calc = api;
  if (typeof module !== 'object' || !module.exports) {
    Object.assign(root, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, (root) => {
  'use strict';

  const CK = (typeof module === 'object' && module.exports)
    ? require('./calc-kit.js')
    : root.CalculatorKit;
  const DESC = (typeof module === 'object' && module.exports)
    ? require('./calc-descriptor.js')
    : root.CalculatorDescriptor;

  if (!CK || !DESC) {
    throw new Error('ph-retirement-ra7641: calc-kit.js and calc-descriptor.js must be loaded before calc.js');
  }

  const engine = CK.createCalculatorEngine(DESC);

  const LAW_META = Object.freeze({
    ruleSetId: DESC.ruleSets[0].id,
    region: DESC.LAW_META.region,
    taxYear: DESC.LAW_META.taxYear,
    effectiveFrom: DESC.LAW_META.effectiveFrom,
    effectiveTo: DESC.LAW_META.effectiveTo,
    reviewDue: DESC.LAW_META.reviewDue,
    authority: DESC.LAW_META.authority,
    officialUrl: DESC.LAW_META.officialUrl,
    currency: DESC.format.currency,
    timeZone: DESC.LAW_META.timeZone
  });

  const STORAGE_KEYS = Object.freeze({
    stateV1: 'ph-retirement-ra7641.state.v1',
    stateV2: 'ph-retirement-ra7641.state.v2'
  });

  const MONTHLY_FACTORS = Object.freeze({
    '313': Object.freeze({ id: '313', numerator: 12, denominator: 313, daysPerMonth: 313 / 12, label: '313/12 (26.08 days/mo · 6-day week)' }),
    '261': Object.freeze({ id: '261', numerator: 12, denominator: 261, daysPerMonth: 261 / 12, label: '261/12 (21.75 days/mo · 5-day week)' }),
    '365': Object.freeze({ id: '365', numerator: 12, denominator: 365, daysPerMonth: 365 / 12, label: '365/12 (30.42 days/mo · calendar)' }),
    '30': Object.freeze({ id: '30', numerator: 1, denominator: 30, daysPerMonth: 30, label: '30.00 days/mo (fixed 30-day)' })
  });

  const MAX_SALARY_CENTAVOS = 100_000_000_00; // PHP 100,000,000.00
  const STATUTORY_DAYS_PER_YEAR = 22.5;
  const MIN_SERVICE_YEARS = 5;
  const DEFAULT_EVAL_DATE = '2026-06-01';

  const DEFAULTS = Object.freeze({
    payType: 'monthly',
    salaryPhp: '35000',
    factorKey: '313',
    age: '60',
    tenureMode: 'years',
    years: '12',
    months: '7',
    hireDate: '2013-05-01',
    retireDate: '2025-12-01',
    isMiner: false,
    exemptSmall: false,
    customDays: '22.5',
    employeeName: '',
    companyName: ''
  });

  function parseIsoUtcDate(isoStr) {
    const parsed = CK.parseStrictIsoDate(isoStr);
    if (parsed.status !== 'ok') return null;
    const v = parsed.value;
    return {
      year: v.year,
      month: v.month,
      day: v.day,
      ts: v.dayIndex * 86_400_000
    };
  }

  function isLawReviewDue(referenceDate = new Date()) {
    const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
    if (Number.isNaN(ref.getTime())) return false;
    return CK.checkLawReviewDue(LAW_META, ref).due;
  }

  function clampSalaryPhp(val, fallback = 35000) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const centavos = Math.round(n * 100);
    return Math.min(MAX_SALARY_CENTAVOS, Math.max(0, centavos)) / 100;
  }

  function toCentavos(phpAmount, fallback = 0) {
    const n = Number(phpAmount);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(MAX_SALARY_CENTAVOS, Math.max(0, Math.round(n * 100)));
  }

  function clampInt(val, min, max, fallback) {
    const n = Math.trunc(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function clampCustomDays(val, fallback = STATUTORY_DAYS_PER_YEAR) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(365, Math.max(STATUTORY_DAYS_PER_YEAR, Math.round(n * 100) / 100));
  }

  function computeServiceDates(hireIso, retireIso) {
    const res = CK.computeCompletedTenure(hireIso, retireIso, { feb29Policy: 'feb28' });
    if (res.status !== 'ok') {
      return { valid: false, years: 0, months: 0, days: 0, totalDays: 0, reason: res.reason };
    }
    const start = CK.parseStrictIsoDate(hireIso).value;
    const end = CK.parseStrictIsoDate(retireIso).value;
    return {
      valid: true,
      years: Number(res.value.fullYears),
      months: Number(res.value.remMonths),
      days: Number(res.value.remDays),
      totalDays: end.dayIndex - start.dayIndex
    };
  }

  function normalizeConfig(input = {}) {
    const payType = input.payType === 'daily' ? 'daily' : 'monthly';
    const defaultPhp = payType === 'daily' ? 1342 : 35000;
    const salaryPhp = clampSalaryPhp(input.salaryPhp, defaultPhp);
    const factorKey = Object.hasOwn(MONTHLY_FACTORS, input.factorKey) ? input.factorKey : '313';
    const age = clampInt(input.age, 18, 100, 60);
    const tenureMode = input.tenureMode === 'dates' ? 'dates' : 'years';
    const years = clampInt(input.years, 0, 70, 12);
    const months = clampInt(input.months, 0, 11, 7);
    const hireDate = parseIsoUtcDate(input.hireDate) ? input.hireDate : '2013-05-01';
    const retireDate = parseIsoUtcDate(input.retireDate) ? input.retireDate : '2025-12-01';
    const isMiner = Boolean(input.isMiner);
    const exemptSmall = Boolean(input.exemptSmall);
    const customDays = clampCustomDays(input.customDays, STATUTORY_DAYS_PER_YEAR);
    const employeeName = typeof input.employeeName === 'string' ? input.employeeName.slice(0, 80) : '';
    const companyName = typeof input.companyName === 'string' ? input.companyName.slice(0, 80) : '';

    return {
      payType,
      salaryPhp,
      factorKey,
      age,
      tenureMode,
      years,
      months,
      hireDate,
      retireDate,
      isMiner,
      exemptSmall,
      customDays,
      employeeName,
      companyName
    };
  }

  function rawOrDefault(input, key, fallback) {
    if (!input || !Object.prototype.hasOwnProperty.call(input, key) || input[key] === undefined) {
      return fallback;
    }
    const v = input[key];
    if (v === null) return '';
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NaN';
    return String(v);
  }

  function toEngineInput(input = {}) {
    const payType = rawOrDefault(input, 'payType', DEFAULTS.payType);
    const defaultSalary = payType === 'daily' ? '1342' : DEFAULTS.salaryPhp;
    const isMinerRaw = Object.prototype.hasOwnProperty.call(input, 'isMiner') && input.isMiner !== undefined
      ? input.isMiner
      : DEFAULTS.isMiner;
    const exemptRaw = Object.prototype.hasOwnProperty.call(input, 'exemptSmall') && input.exemptSmall !== undefined
      ? input.exemptSmall
      : DEFAULTS.exemptSmall;

    return {
      payType,
      salaryPhp: rawOrDefault(input, 'salaryPhp', defaultSalary),
      factorKey: rawOrDefault(input, 'factorKey', DEFAULTS.factorKey),
      age: rawOrDefault(input, 'age', DEFAULTS.age),
      tenureMode: rawOrDefault(input, 'tenureMode', DEFAULTS.tenureMode),
      years: rawOrDefault(input, 'years', DEFAULTS.years),
      months: rawOrDefault(input, 'months', DEFAULTS.months),
      hireDate: rawOrDefault(input, 'hireDate', DEFAULTS.hireDate),
      retireDate: rawOrDefault(input, 'retireDate', DEFAULTS.retireDate),
      isMiner: typeof isMinerRaw === 'boolean' ? isMinerRaw : isMinerRaw,
      exemptSmall: typeof exemptRaw === 'boolean' ? exemptRaw : exemptRaw,
      customDays: rawOrDefault(input, 'customDays', DEFAULTS.customDays),
      employeeName: rawOrDefault(input, 'employeeName', DEFAULTS.employeeName),
      companyName: rawOrDefault(input, 'companyName', DEFAULTS.companyName)
    };
  }

  function toNum(v) {
    return typeof v === 'bigint' ? CK.toSafeIntegerOrThrow(v) : v;
  }

  function evaluateStrict(input = {}, options = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, status: 'invalid', errorField: 'salaryPhp', reason: 'invalid-input', actionsAllowed: false };
    }
    const evalDate = (options && Object.prototype.hasOwnProperty.call(options, 'evaluationDate') && options.evaluationDate !== undefined)
      ? options.evaluationDate
      : DEFAULT_EVAL_DATE;
    const now = options?.now instanceof Date ? options.now : new Date();
    const engInput = toEngineInput(input);
    const res = engine.evaluate(engInput, { evaluationDate: evalDate, now });
    if (!res.actionsAllowed) {
      return {
        ok: false,
        status: res.status,
        errorField: res.errorField,
        reason: res.reason,
        actionsAllowed: false,
        ruleSetId: res.ruleSetId,
        evaluationDate: res.evaluationDate,
        reviewNotice: res.reviewNotice,
        config: engInput,
        factor: MONTHLY_FACTORS[engInput.factorKey] || MONTHLY_FACTORS['313'],
        datesValid: res.errorField !== 'hireDate' && res.errorField !== 'retireDate',
        salaryCentavos: null,
        dailyCentavos: null,
        actualYears: null,
        actualMonths: null,
        actualDays: null,
        roundedUpBySixMonths: false,
        creditedYears: null,
        optionalAge: engInput.isMiner ? 50 : 60,
        compulsoryAge: engInput.isMiner ? 60 : 65,
        meetsTenure: false,
        meetsAge: false,
        meetsCompulsoryAge: false,
        retirementType: 'invalid',
        coveredEmployer: !engInput.exemptSmall,
        statutoryEligible: false,
        birTaxExempt: false,
        base15Centavos: null,
        sil5Centavos: null,
        thirteenth25Centavos: null,
        referenceTotalCentavos: null,
        statutoryTotalCentavos: null,
        hasCustomRate: false,
        companyTotalCentavos: null,
        excessOverStatutoryCentavos: null,
        csv: null
      };
    }

    const out = res.snapshot.outputs;
    const salaryParsed = CK.parseStrictInputNumber(String(engInput.salaryPhp), {
      digits: 2,
      decimal: '.',
      group: ',',
      allowGrouping: true,
      signed: false
    });
    const salaryCentavos = salaryParsed.status === 'ok' ? toNum(salaryParsed.value) : 0;
    const cfgOut = {
      payType: engInput.payType,
      salaryPhp: salaryCentavos / 100,
      factorKey: engInput.factorKey,
      age: Number(engInput.age),
      tenureMode: engInput.tenureMode,
      years: engInput.tenureMode === 'dates' ? toNum(out.actualYears) : Number(engInput.years),
      months: engInput.tenureMode === 'dates' ? toNum(out.actualMonths) : Number(engInput.months),
      hireDate: engInput.hireDate,
      retireDate: engInput.retireDate,
      isMiner: Boolean(engInput.isMiner),
      exemptSmall: Boolean(engInput.exemptSmall),
      customDays: Number(engInput.customDays),
      employeeName: engInput.employeeName,
      companyName: engInput.companyName
    };

    return {
      ok: true,
      status: 'ok',
      errorField: null,
      reason: null,
      actionsAllowed: true,
      ruleSetId: res.snapshot.ruleSetId,
      evaluationDate: res.snapshot.evaluationDate,
      reviewNotice: res.snapshot.reviewNotice,
      config: cfgOut,
      salaryCentavos,
      dailyCentavos: toNum(out.dailyCentavos),
      factor: MONTHLY_FACTORS[cfgOut.factorKey],
      datesValid: true,
      actualYears: toNum(out.actualYears),
      actualMonths: toNum(out.actualMonths),
      actualDays: toNum(out.actualDays),
      roundedUpBySixMonths: out.roundedUpBySixMonths,
      creditedYears: toNum(out.creditedYears),
      optionalAge: toNum(out.optionalAge),
      compulsoryAge: toNum(out.compulsoryAge),
      meetsTenure: out.meetsTenure,
      meetsAge: out.meetsAge,
      meetsCompulsoryAge: out.meetsCompulsoryAge,
      retirementType: out.retirementType,
      coveredEmployer: out.coveredEmployer,
      statutoryEligible: out.statutoryEligible,
      birTaxExempt: out.birTaxExempt,
      base15Centavos: toNum(out.base15Centavos),
      sil5Centavos: toNum(out.sil5Centavos),
      thirteenth25Centavos: toNum(out.thirteenth25Centavos),
      referenceTotalCentavos: toNum(out.referenceTotalCentavos),
      statutoryTotalCentavos: toNum(out.statutoryTotalCentavos),
      hasCustomRate: out.hasCustomRate,
      companyTotalCentavos: toNum(out.companyTotalCentavos),
      excessOverStatutoryCentavos: toNum(out.excessOverStatutoryCentavos),
      csv: res.snapshot.csv
    };
  }

  function calculateRetirementPay(input = {}, options = {}) {
    return evaluateStrict(input, options);
  }

  function formatPhp(centavos) {
    if (centavos === null || centavos === undefined) return '—';
    let safeBig;
    if (typeof centavos === 'bigint') {
      safeBig = centavos;
    } else if (Number.isFinite(centavos)) {
      safeBig = BigInt(Math.round(centavos));
    } else {
      return '—';
    }
    const neg = safeBig < 0n;
    const abs = neg ? -safeBig : safeBig;
    const pesos = abs / 100n;
    const cents = abs % 100n;
    const pesoStr = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${neg ? '-' : ''}₱${pesoStr}.${cents.toString().padStart(2, '0')}`;
  }

  function escapeCsvCell(value) {
    return CK.formatCsvCell({ kind: 'text', value });
  }

  function isValidStateV1(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    const keys = Object.keys(DEFAULTS);
    for (const k of keys) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) return false;
    }
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== 1) return false;
    return evaluateStrict(raw).ok === true;
  }

  function transformV1ToV2(v1) {
    const clean = {
      payType: v1.payType,
      salaryPhp: Number(v1.salaryPhp),
      factorKey: v1.factorKey,
      age: Number(v1.age),
      tenureMode: v1.tenureMode,
      years: Number(v1.years),
      months: Number(v1.months),
      hireDate: String(v1.hireDate),
      retireDate: String(v1.retireDate),
      isMiner: Boolean(v1.isMiner),
      exemptSmall: Boolean(v1.exemptSmall),
      customDays: Number(v1.customDays),
      employeeName: String(v1.employeeName ?? '').slice(0, 80),
      companyName: String(v1.companyName ?? '').slice(0, 80)
    };
    return {
      schemaVersion: 2,
      engineVersion: CK.ENGINE_VERSION,
      state: clean
    };
  }

  function isValidStateV2(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (raw.schemaVersion !== 2 || !raw.state || typeof raw.state !== 'object') return false;
    return isValidStateV1({ ...raw.state, schemaVersion: 1 });
  }

  function projectV2ToV1(v2) {
    if (!isValidStateV2(v2)) return { lossless: false, v1State: null };
    return {
      lossless: true,
      v1State: {
        ...v2.state,
        schemaVersion: 1
      }
    };
  }

  return Object.freeze({
    LAW_META,
    STORAGE_KEYS,
    MONTHLY_FACTORS,
    MAX_SALARY_CENTAVOS,
    STATUTORY_DAYS_PER_YEAR,
    MIN_SERVICE_YEARS,
    DEFAULT_EVAL_DATE,
    DEFAULTS,
    parseIsoUtcDate,
    isLawReviewDue,
    clampSalaryPhp,
    toCentavos,
    computeServiceDates,
    normalizeConfig,
    toEngineInput,
    evaluateStrict,
    calculateRetirementPay,
    formatPhp,
    escapeCsvCell,
    isValidStateV1,
    transformV1ToV2,
    isValidStateV2,
    projectV2ToV1
  });
});
