'use strict';

// Philippines Republic Act No. 7641 (Retirement Pay Law / Labor Code Art. 302)
// Pure calculation engine using integer centavos (1 PHP = 100 centavos) and Date.UTC()
// to guarantee zero rounding drift and immunity to daylight-saving-time shifts.

const LAW_META = Object.freeze({
  region: 'PH',
  taxYear: '2025-2026',
  effectiveFrom: '1993-01-07',
  reviewDue: '2027-01-31',
  authority: 'Department of Labor and Employment (DOLE) / Bureau of Internal Revenue (BIR)',
  officialUrl: 'https://bwc.dole.gov.ph/'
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

function parseIsoUtcDate(isoStr) {
  if (typeof isoStr !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoStr.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const ts = Date.UTC(y, mo - 1, d);
  const dt = new Date(ts);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { year: y, month: mo, day: d, ts };
}

function daysInUtcMonth(year, month1Based) {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function isLawReviewDue(referenceDate = new Date()) {
  const due = parseIsoUtcDate(LAW_META.reviewDue);
  if (!due) return false;
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(ref.getTime())) return false;
  const todayUtc = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
  return todayUtc > due.ts;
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
  const start = parseIsoUtcDate(hireIso);
  const end = parseIsoUtcDate(retireIso);
  if (!start || !end) return { valid: false, years: 0, months: 0, days: 0, totalDays: 0 };
  if (end.ts < start.ts) return { valid: false, years: 0, months: 0, days: 0, totalDays: 0 };

  let years = end.year - start.year;
  let months = end.month - start.month;
  let days = end.day - start.day;

  if (days < 0) {
    months -= 1;
    const prevMonthYear = end.month === 1 ? end.year - 1 : end.year;
    const prevMonth = end.month === 1 ? 12 : end.month - 1;
    const clampedStartDay = Math.min(start.day, daysInUtcMonth(prevMonthYear, prevMonth));
    days = daysInUtcMonth(prevMonthYear, prevMonth) - clampedStartDay + end.day;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((end.ts - start.ts) / 86_400_000);
  return { valid: true, years, months, days, totalDays };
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

function calculateRetirementPay(input = {}) {
  const cfg = normalizeConfig(input);
  const salaryCentavos = toCentavos(cfg.salaryPhp, 0);
  const factor = MONTHLY_FACTORS[cfg.factorKey];

  let dailyCentavos = salaryCentavos;
  if (cfg.payType === 'monthly') {
    dailyCentavos = Math.round((salaryCentavos * factor.numerator) / factor.denominator);
  }

  let actualYears = cfg.years;
  let actualMonths = cfg.months;
  let actualDays = 0;
  let datesValid = true;

  if (cfg.tenureMode === 'dates') {
    const diff = computeServiceDates(cfg.hireDate, cfg.retireDate);
    datesValid = diff.valid;
    actualYears = diff.years;
    actualMonths = diff.months;
    actualDays = diff.days;
  }

  const meetsTenure = datesValid && actualYears >= MIN_SERVICE_YEARS;
  const roundedUpBySixMonths = actualMonths >= 6;
  const creditedYears = datesValid ? actualYears + (roundedUpBySixMonths ? 1 : 0) : 0;

  const optionalAge = cfg.isMiner ? 50 : 60;
  const compulsoryAge = cfg.isMiner ? 60 : 65;
  const meetsOptionalAge = cfg.age >= optionalAge;
  const meetsCompulsoryAge = cfg.age >= compulsoryAge;
  const meetsAge = meetsOptionalAge;
  const retirementType = meetsCompulsoryAge ? 'compulsory' : meetsOptionalAge ? 'optional' : 'underage';

  const coveredEmployer = !cfg.exemptSmall;
  const statutoryEligible = datesValid && coveredEmployer && meetsTenure && meetsAge;
  const birTaxExempt = statutoryEligible;

  // Exact integer centavos breakdown (15 + 5 + 2.5 = 22.5 days/credited year)
  // Conservation invariant: base15 + sil5 + thirteenth25 === referenceTotalCentavos
  const referenceTotalCentavos = Math.round((dailyCentavos * 45 * creditedYears) / 2);
  const base15Centavos = dailyCentavos * 15 * creditedYears;
  const sil5Centavos = dailyCentavos * 5 * creditedYears;
  const thirteenth25Centavos = referenceTotalCentavos - base15Centavos - sil5Centavos;

  const statutoryTotalCentavos = statutoryEligible ? referenceTotalCentavos : 0;

  // Optional Company / CBA custom rate (days per credited year)
  const hasCustomRate = cfg.customDays > STATUTORY_DAYS_PER_YEAR;
  const companyTotalCentavos = Math.round(dailyCentavos * cfg.customDays * creditedYears);
  const excessOverStatutoryCentavos = Math.max(0, companyTotalCentavos - referenceTotalCentavos);

  return {
    config: cfg,
    dailyCentavos,
    salaryCentavos,
    factor,
    datesValid,
    actualYears,
    actualMonths,
    actualDays,
    roundedUpBySixMonths,
    creditedYears,
    optionalAge,
    compulsoryAge,
    meetsTenure,
    meetsAge,
    meetsCompulsoryAge,
    retirementType,
    coveredEmployer,
    statutoryEligible,
    birTaxExempt,
    base15Centavos,
    sil5Centavos,
    thirteenth25Centavos,
    referenceTotalCentavos,
    statutoryTotalCentavos,
    hasCustomRate,
    companyTotalCentavos,
    excessOverStatutoryCentavos
  };
}

function formatPhp(centavos) {
  const safe = Number.isFinite(centavos) ? Math.round(centavos) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const pesos = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${sign}₱${pesos.toLocaleString('en-US')}.${String(cents).padStart(2, '0')}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
  if (/[",\n\r]/.test(safe)) {
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return safe;
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    MONTHLY_FACTORS,
    MAX_SALARY_CENTAVOS,
    STATUTORY_DAYS_PER_YEAR,
    MIN_SERVICE_YEARS,
    parseIsoUtcDate,
    isLawReviewDue,
    clampSalaryPhp,
    toCentavos,
    computeServiceDates,
    normalizeConfig,
    calculateRetirementPay,
    formatPhp,
    escapeCsvCell
  };
}
