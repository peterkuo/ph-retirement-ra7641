'use strict';

const el = id => document.getElementById(id);
const stateKey = STORAGE_KEYS.stateV1;
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

const DEFAULT_SAMPLE = Object.freeze({
  payType: 'monthly',
  salaryPhp: 35000,
  factorKey: '313',
  age: 60,
  tenureMode: 'years',
  years: 12,
  months: 7,
  hireDate: '2013-05-01',
  retireDate: '2025-12-01',
  isMiner: false,
  exemptSmall: false,
  customDays: 22.5,
  employeeName: '',
  companyName: ''
});

const BLANK_STATE = Object.freeze({
  payType: 'monthly',
  salaryPhp: 0,
  factorKey: '313',
  age: 60,
  tenureMode: 'years',
  years: 0,
  months: 0,
  hireDate: '2020-01-01',
  retireDate: '2025-01-01',
  isMiner: false,
  exemptSmall: false,
  customDays: 22.5,
  employeeName: '',
  companyName: ''
});

const SAMPLES = Object.freeze({
  opt60: DEFAULT_SAMPLE,
  comp65: Object.freeze({
    ...DEFAULT_SAMPLE,
    payType: 'monthly',
    salaryPhp: 45000,
    factorKey: '261',
    age: 65,
    tenureMode: 'years',
    years: 15,
    months: 0
  }),
  daily: Object.freeze({
    ...DEFAULT_SAMPLE,
    payType: 'daily',
    salaryPhp: 895,
    age: 60,
    tenureMode: 'years',
    years: 8,
    months: 6
  })
});

const FIELD_META = Object.freeze({
  salaryPhp: { inputId: 'salaryInput', msgKey: 'errSalary' },
  age: { inputId: 'ageInput', msgKey: 'errAge' },
  years: { inputId: 'yearsInput', msgKey: 'errYears' },
  months: { inputId: 'monthsInput', msgKey: 'errMonths' },
  hireDate: { inputId: 'hireDateInput', msgKey: 'errHireDate' },
  retireDate: { inputId: 'retireDateInput', msgKey: 'errRetireDate' },
  customDays: { inputId: 'customDaysInput', msgKey: 'errCustomDays' }
});

let state = loadState();
let drafts = new Map();
let activeSample = detectActiveSample(state);
let undoSnapshot = null;
let toastTimer = 0;

function detectActiveSample(cfg) {
  for (const [k, s] of Object.entries(SAMPLES)) {
    if (
      cfg.payType === s.payType &&
      cfg.salaryPhp === s.salaryPhp &&
      cfg.factorKey === s.factorKey &&
      cfg.age === s.age &&
      cfg.tenureMode === s.tenureMode &&
      cfg.years === s.years &&
      cfg.months === s.months &&
      cfg.isMiner === s.isMiner &&
      cfg.exemptSmall === s.exemptSmall &&
      cfg.customDays === s.customDays
    ) {
      return k;
    }
  }
  return '';
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return normalizeConfig(DEFAULT_SAMPLE);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return normalizeConfig(DEFAULT_SAMPLE);
    return normalizeConfig(parsed);
  } catch {
    return normalizeConfig(DEFAULT_SAMPLE);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 1 }));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly.
  }
}

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? (options.canUndo ? 4500 : 2200);
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
    toast.classList.add('has-action');
  } else if (undoBtn) {
    undoBtn.hidden = true;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show', 'has-action');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function setValueIfUnfocused(id, value, force = false) {
  const node = el(id);
  if (!node) return;
  if (force || document.activeElement !== node) {
    node.value = String(value);
  }
}

function effectiveInputPayload() {
  const merged = { ...state };
  for (const [k, v] of drafts.entries()) {
    merged[k] = v;
  }
  return merged;
}

function syncControlsFromState(force = false) {
  el('payTypeMonthly').setAttribute('aria-pressed', String(state.payType === 'monthly'));
  el('payTypeDaily').setAttribute('aria-pressed', String(state.payType === 'daily'));
  el('factorRow').hidden = state.payType === 'daily';
  if (!drafts.has('salaryPhp')) setValueIfUnfocused('salaryInput', state.salaryPhp, force);
  el('factorSelect').value = state.factorKey;
  if (!drafts.has('age')) setValueIfUnfocused('ageInput', state.age, force);
  el('tenureByYears').setAttribute('aria-pressed', String(state.tenureMode === 'years'));
  el('tenureByDates').setAttribute('aria-pressed', String(state.tenureMode === 'dates'));
  el('yearsGroup').hidden = state.tenureMode === 'dates';
  el('datesGroup').hidden = state.tenureMode !== 'dates';
  if (!drafts.has('years')) setValueIfUnfocused('yearsInput', state.years, force);
  if (!drafts.has('months')) setValueIfUnfocused('monthsInput', state.months, force);
  if (!drafts.has('hireDate')) el('hireDateInput').value = state.hireDate;
  if (!drafts.has('retireDate')) el('retireDateInput').value = state.retireDate;
  el('isMinerCheck').checked = state.isMiner;
  el('exemptSmallCheck').checked = state.exemptSmall;
  if (!drafts.has('customDays')) setValueIfUnfocused('customDaysInput', state.customDays, force);
  setValueIfUnfocused('employeeNameInput', state.employeeName, force);
  setValueIfUnfocused('companyNameInput', state.companyName, force);

  for (const btn of document.querySelectorAll('[data-sample]')) {
    btn.classList.toggle('is-active', drafts.size === 0 && btn.dataset.sample === activeSample);
  }
}

function clearFieldErrors() {
  for (const meta of Object.values(FIELD_META)) {
    const input = el(meta.inputId);
    const errId = meta.inputId + 'Error';
    const existing = el(errId);
    if (existing) existing.remove();
    if (input) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-errormessage');
    }
  }
}

function showFieldError(fieldKey, reason) {
  const t = messages.en;
  const meta = FIELD_META[fieldKey];
  if (!meta) return;
  const input = el(meta.inputId);
  if (!input) return;
  const errId = meta.inputId + 'Error';
  let text = t[meta.msgKey] || t.errGeneric;
  if (reason === 'end-before-start') text = t.errDateOrder;
  const existing = el(errId);
  if (existing) {
    existing.textContent = text;
  } else {
    const note = document.createElement('small');
    note.id = errId;
    note.className = 'field-error';
    note.setAttribute('role', 'alert');
    note.textContent = text;
    const anchor = input.closest('.input-box') || input;
    anchor.insertAdjacentElement('afterend', note);
  }
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-errormessage', errId);

  // If error is inside collapsed <details id="advancedOptions">, expand it so user sees the alert.
  const details = input.closest('details');
  if (details && !details.open) details.open = true;
}

function setActionButtonsDisabled(disabled) {
  for (const id of ['copySummaryBtn', 'printSheetBtn', 'downloadCsvBtn']) {
    const btn = el(id);
    if (btn) btn.disabled = disabled;
  }
}

function buildPlainSummary(res) {
  const t = messages.en;
  const lines = [
    `PH RA 7641 Retirement Pay (${LAW_META.taxYear})`,
    `Daily Rate: ${formatPhp(res.dailyCentavos)}`,
    `Service Tenure: ${res.actualYears} yr ${res.actualMonths} mo -> ${res.creditedYears} credited yr`,
    `15 days Basic: ${formatPhp(res.base15Centavos)}`,
    `5 days SIL: ${formatPhp(res.sil5Centavos)}`,
    `2.5 days 13th-Month: ${formatPhp(res.thirteenth25Centavos)}`,
    `Statutory Minimum (22.5 days/yr): ${formatPhp(res.statutoryTotalCentavos)}`,
    `Eligibility: ${res.statutoryEligible ? 'Eligible' : 'Not Eligible'} | BIR Tax: ${res.birTaxExempt ? 'Tax-Exempt (NIRC Sec. 32(B)(6)(a))' : 'Check status'}`
  ];
  if (res.hasCustomRate) {
    lines.push(`Company/CBA Plan (${res.config.customDays} days/yr): ${formatPhp(res.companyTotalCentavos)}`);
  }
  lines.push(t.disclaimerShort);
  return lines.join('\n');
}

function renderRetracted(res) {
  const t = messages.en;
  clearFieldErrors();
  const errField = res.errorField;
  if (res.reason === 'end-before-start') {
    showFieldError('retireDate', 'end-before-start');
  } else if (errField === 'hireDate' || errField === 'retireDate') {
    const hOk = CalculatorKit.parseStrictIsoDate(el('hireDateInput').value).status === 'ok';
    const rOk = CalculatorKit.parseStrictIsoDate(el('retireDateInput').value).status === 'ok';
    if (!hOk) showFieldError('hireDate', res.reason);
    if (!rOk) showFieldError('retireDate', res.reason);
    if (hOk && rOk) showFieldError(errField, res.reason);
  } else if (errField) {
    showFieldError(errField, res.reason);
  }
  setActionButtonsDisabled(true);

  const isDateErr = errField === 'hireDate' || errField === 'retireDate' || res.reason === 'end-before-start';
  const badgeText = isDateErr ? t.badgeInvalidDates : t.badgeInvalidInput;
  el('tenureSummaryText').textContent = '';

  el('dailyPreview').textContent = '—';
  const badge = el('eligibilityBadge');
  badge.className = 'status-badge is-danger';
  badge.textContent = badgeText;

  const birBadge = el('birBadge');
  birBadge.className = 'status-badge is-neutral';
  birBadge.textContent = t.birCheck;

  el('heroLabel').textContent = t.heroLabelInvalid;
  el('heroOutput').textContent = '—';
  el('heroOutput').classList.add('is-retracted');
  el('heroSub').textContent = '';
  el('referenceNotice').hidden = true;

  el('bdTotalLabel').textContent = 'Statutory Total (22.5 days/yr)';
  for (const id of ['bd15Val', 'bd5Val', 'bd25Val', 'bdTotalVal']) {
    el(id).textContent = '—';
  }
  el('bdCompanyRow').hidden = true;
  el('bdExcessRow').hidden = true;

  el('chkAgeItem').className = 'chk-item is-pending';
  el('chkAgeText').textContent = 'Age requirement pending valid input';
  el('chkTenureItem').className = 'chk-item is-pending';
  el('chkTenureText').textContent = 'Service tenure pending valid input';
  el('chkEmployerItem').className = 'chk-item is-pending';
  el('chkEmployerText').textContent = 'Employer coverage pending valid input';

  el('msbStatus').textContent = badgeText;
  el('msbStatus').className = 'msb-status is-warn';
  el('msbSub').textContent = '';
  el('msbAmount').textContent = '—';

  el('printEmployee').textContent = state.employeeName.trim() || '—';
  el('printCompany').textContent = state.companyName.trim() || '—';
  el('printTenure').textContent = '—';
  el('printAge').textContent = '—';
}

function render() {
  const t = messages.en;
  const res = calculateRetirementPay(effectiveInputPayload());

  el('salaryInputLabel').textContent = state.payType === 'daily' ? t.salaryLabelDaily : t.salaryLabelMonthly;

  if (!res.ok) {
    renderRetracted(res);
    return;
  }

  clearFieldErrors();
  setActionButtonsDisabled(false);
  el('heroOutput').classList.remove('is-retracted');
  el('dailyPreview').textContent = formatPhp(res.dailyCentavos);

  let txt = t.tenureSummary
    .replace('{years}', res.actualYears)
    .replace('{months}', res.actualMonths)
    .replace('{credited}', res.creditedYears);
  if (res.roundedUpBySixMonths) txt += ' ' + t.tenureRoundedNote;
  el('tenureSummaryText').textContent = txt;

  const badge = el('eligibilityBadge');
  badge.className = 'status-badge';
  let statusText = '';
  if (state.exemptSmall) {
    badge.classList.add('is-warn');
    statusText = t.badgeExempt;
  } else if (!res.meetsTenure) {
    badge.classList.add('is-warn');
    statusText = t.badgeShortTenure;
  } else if (!res.meetsAge) {
    badge.classList.add('is-warn');
    statusText = t.badgeUnderage;
  } else if (state.isMiner) {
    badge.classList.add('is-ok');
    statusText = res.retirementType === 'compulsory' ? t.badgeEligibleMinerComp : t.badgeEligibleMinerOpt;
  } else {
    badge.classList.add('is-ok');
    statusText = res.retirementType === 'compulsory' ? t.badgeEligibleComp : t.badgeEligibleOpt;
  }
  badge.textContent = statusText;

  const birBadge = el('birBadge');
  birBadge.className = 'status-badge ' + (res.birTaxExempt ? 'is-ok' : 'is-neutral');
  birBadge.textContent = res.birTaxExempt ? t.birExempt : t.birCheck;

  el('heroLabel').textContent = res.statutoryEligible ? t.heroLabelEligible : t.heroLabelIneligible;
  el('heroOutput').textContent = formatPhp(res.statutoryTotalCentavos);
  el('heroSub').textContent = `${res.creditedYears} credited yr × 22.5 days × ${formatPhp(res.dailyCentavos)}/day`;

  const refNotice = el('referenceNotice');
  if (!res.statutoryEligible && res.referenceTotalCentavos > 0) {
    refNotice.hidden = false;
    refNotice.textContent = `${t.heroLabelReference}: ${formatPhp(res.referenceTotalCentavos)} (if statutory conditions were met)`;
  } else {
    refNotice.hidden = true;
  }

  el('bd15Val').textContent = formatPhp(res.base15Centavos);
  el('bd5Val').textContent = formatPhp(res.sil5Centavos);
  el('bd25Val').textContent = formatPhp(res.thirteenth25Centavos);
  el('bdTotalLabel').textContent = t.bdStatutoryTotal.replace('{yrs}', res.creditedYears);
  el('bdTotalVal').textContent = formatPhp(res.referenceTotalCentavos);

  el('bdCompanyRow').hidden = !res.hasCustomRate;
  el('bdExcessRow').hidden = !res.hasCustomRate;
  if (res.hasCustomRate) {
    el('bdCompanyLabel').textContent = t.bdCompanyTotal.replace('{days}', res.config.customDays).replace('{yrs}', res.creditedYears);
    el('bdCompanyVal').textContent = formatPhp(res.companyTotalCentavos);
    el('bdExcessVal').textContent = formatPhp(res.excessOverStatutoryCentavos);
  }

  el('chkAgeItem').className = 'chk-item ' + (res.meetsAge ? 'is-pass' : 'is-fail');
  el('chkAgeText').textContent = (res.meetsAge ? t.chkAgePass : t.chkAgeFail).replace('{min}', res.optionalAge);
  el('chkTenureItem').className = 'chk-item ' + (res.meetsTenure ? 'is-pass' : 'is-fail');
  el('chkTenureText').textContent = res.meetsTenure ? t.chkTenurePass : t.chkTenureFail;
  el('chkEmployerItem').className = 'chk-item ' + (res.coveredEmployer ? 'is-pass' : 'is-fail');
  el('chkEmployerText').textContent = res.coveredEmployer ? t.chkEmployerPass : t.chkEmployerExempt;

  // Mobile sticky summary bar
  el('msbStatus').textContent = statusText;
  el('msbStatus').className = 'msb-status' + (res.statutoryEligible ? '' : ' is-warn');
  el('msbSub').textContent = `${res.creditedYears} yr × 22.5 d`;
  el('msbAmount').textContent = formatPhp(res.statutoryTotalCentavos);

  // Print-only labels
  el('printEmployee').textContent = state.employeeName.trim() || '—';
  el('printCompany').textContent = state.companyName.trim() || '—';
  el('printTenure').textContent = `${res.actualYears} yr ${res.actualMonths} mo (${res.creditedYears} credited yr)`;
  el('printAge').textContent = `${res.config.age} yrs (${state.isMiner ? 'Miner RA 10757' : 'Private Sector'})`;
}

function updateState(patch, options = {}) {
  if (options.clearDrafts) {
    drafts.clear();
  } else {
    for (const k of Object.keys(patch)) drafts.delete(k);
  }
  state = normalizeConfig({ ...state, ...patch });
  activeSample = detectActiveSample(state);
  saveState();
  syncControlsFromState(Boolean(options.force));
  render();
}

function handleValidatedFieldInput(key, node) {
  const raw = node.validity && node.validity.badInput ? '__invalid__' : node.value;
  const candidate = { ...effectiveInputPayload(), [key]: raw };
  const res = calculateRetirementPay(candidate);
  if (res.ok) {
    drafts.delete(key);
    if (key === 'hireDate' || key === 'retireDate') {
      drafts.delete('hireDate');
      drafts.delete('retireDate');
    }
    state = normalizeConfig({ ...state, [key]: res.config[key] });
    activeSample = detectActiveSample(state);
    saveState();
  } else if (res.errorField === key || (res.reason === 'end-before-start' && (key === 'hireDate' || key === 'retireDate'))) {
    drafts.set(key, raw);
  } else {
    // This field itself may be valid while another field still holds an invalid draft.
    const isoCheck = calculateRetirementPay({ ...state, [key]: raw });
    if (isoCheck.ok) {
      drafts.delete(key);
      state = normalizeConfig({ ...state, [key]: isoCheck.config[key] });
      activeSample = detectActiveSample(state);
      saveState();
    } else {
      drafts.set(key, raw);
    }
  }
  syncControlsFromState(false);
  render();
}

function initTranslations() {
  const t = messages.en;
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  el('version').textContent = typeof RELEASE === 'string' ? RELEASE : 'v002';
  for (const id of ['help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : 'v002';
    const params = new URLSearchParams({ app: 'ph-retirement-ra7641', v: ver, lang: 'en' });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  const banner = el('lawReviewBanner');
  if (banner) banner.hidden = !isLawReviewDue();
}

function switchMobileTab(target) {
  const showBreakdown = target === 'breakdown';
  el('tabInputs').setAttribute('aria-selected', String(!showBreakdown));
  el('tabBreakdown').setAttribute('aria-selected', String(showBreakdown));
  el('panelInputs').classList.toggle('is-active', !showBreakdown);
  el('panelBreakdown').classList.toggle('is-active', showBreakdown);
  el('mobileSummaryBar').classList.toggle('is-hidden-tab', showBreakdown);
}

el('tabInputs').onclick = () => switchMobileTab('inputs');
el('tabBreakdown').onclick = () => switchMobileTab('breakdown');

el('payTypeMonthly').onclick = () => {
  const nextSalary = state.payType === 'daily'
    ? Math.round((state.salaryPhp * MONTHLY_FACTORS[state.factorKey].denominator) / MONTHLY_FACTORS[state.factorKey].numerator)
    : state.salaryPhp;
  updateState({ payType: 'monthly', salaryPhp: nextSalary }, { force: true });
};
el('payTypeDaily').onclick = () => {
  const res = calculateRetirementPay(state);
  const nextSalary = state.payType === 'monthly' && res.ok ? Math.round(res.dailyCentavos) / 100 : state.salaryPhp;
  updateState({ payType: 'daily', salaryPhp: nextSalary }, { force: true });
};

const bindValidatedInput = (id, key) => {
  const node = el(id);
  node.oninput = () => handleValidatedFieldInput(key, node);
  node.onblur = () => {
    if (!drafts.has(key)) syncControlsFromState(true);
  };
};

bindValidatedInput('salaryInput', 'salaryPhp');
el('factorSelect').onchange = () => updateState({ factorKey: el('factorSelect').value });
bindValidatedInput('ageInput', 'age');
el('agePreset60').onclick = () => updateState({ age: 60 }, { force: true });
el('agePreset65').onclick = () => updateState({ age: 65 }, { force: true });

el('tenureByYears').onclick = () => updateState({ tenureMode: 'years' });
el('tenureByDates').onclick = () => updateState({ tenureMode: 'dates' });
bindValidatedInput('yearsInput', 'years');
bindValidatedInput('monthsInput', 'months');
el('hireDateInput').onchange = () => handleValidatedFieldInput('hireDate', el('hireDateInput'));
el('retireDateInput').onchange = () => handleValidatedFieldInput('retireDate', el('retireDateInput'));

el('isMinerCheck').onchange = () => updateState({ isMiner: el('isMinerCheck').checked });
el('exemptSmallCheck').onchange = () => updateState({ exemptSmall: el('exemptSmallCheck').checked });
bindValidatedInput('customDaysInput', 'customDays');
el('employeeNameInput').oninput = () => { state.employeeName = el('employeeNameInput').value; saveState(); render(); };
el('companyNameInput').oninput = () => { state.companyName = el('companyNameInput').value; saveState(); render(); };

for (const btn of document.querySelectorAll('[data-sample]')) {
  btn.onclick = () => {
    const key = btn.dataset.sample;
    if (!Object.hasOwn(SAMPLES, key)) return;
    undoSnapshot = { ...state };
    updateState(SAMPLES[key], { clearDrafts: true, force: true });
    showToast(messages.en.sampleLoaded, { canUndo: true });
  };
}

el('resetBtn').onclick = () => {
  undoSnapshot = { ...state };
  updateState(BLANK_STATE, { clearDrafts: true, force: true });
  showToast(messages.en.resetDone, { canUndo: true });
};

if (undoBtn) {
  undoBtn.onclick = () => {
    if (!undoSnapshot) return;
    const prev = undoSnapshot;
    undoSnapshot = null;
    updateState(prev, { clearDrafts: true, force: true });
    showToast(messages.en.undone);
  };
}

el('copySummaryBtn').onclick = async () => {
  const res = calculateRetirementPay(effectiveInputPayload());
  if (!res.ok) return;
  const summary = buildPlainSummary(res);
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(summary);
      showToast(messages.en.copied);
      return;
    } catch {}
  }
  try {
    const area = document.createElement('textarea');
    area.value = summary;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    showToast(ok ? messages.en.copied : messages.en.copyFallback);
  } catch {
    showToast(messages.en.copyFallback);
  }
};

el('printSheetBtn').onclick = () => {
  const res = calculateRetirementPay(effectiveInputPayload());
  if (!res.ok) return;
  if (typeof window.print === 'function') window.print();
};

el('downloadCsvBtn').onclick = () => {
  const res = calculateRetirementPay(effectiveInputPayload());
  if (!res.ok) return;
  const rows = [
    ['Item', 'Detail', 'Amount (PHP)'],
    ['Legal Basis', 'PH RA 7641 / Labor Code Art. 302', LAW_META.taxYear],
    ['Employee', state.employeeName || 'N/A', ''],
    ['Employer', state.companyName || 'N/A', ''],
    ['Daily Rate', state.payType === 'monthly' ? `Monthly ${res.config.salaryPhp} / ${state.factorKey}` : 'Direct Daily', { kind: 'validated-number', minor: BigInt(res.dailyCentavos), digits: 2 }],
    ['Service Tenure', `${res.actualYears} yr ${res.actualMonths} mo`, `${res.creditedYears} credited yr`],
    ['15 days Basic Salary', '15 x Daily x Credited Years', { kind: 'validated-number', minor: BigInt(res.base15Centavos), digits: 2 }],
    ['5 days SIL', '5 x Daily x Credited Years', { kind: 'validated-number', minor: BigInt(res.sil5Centavos), digits: 2 }],
    ['2.5 days 13th-Month', '2.5 x Daily x Credited Years', { kind: 'validated-number', minor: BigInt(res.thirteenth25Centavos), digits: 2 }],
    ['Statutory Retirement Pay', res.statutoryEligible ? 'Eligible' : 'Not Eligible', { kind: 'validated-number', minor: BigInt(res.statutoryTotalCentavos), digits: 2 }],
    ...(res.hasCustomRate ? [
      [`Company / CBA Plan (${res.config.customDays} days/yr)`, `${res.creditedYears} credited yr`, { kind: 'validated-number', minor: BigInt(res.companyTotalCentavos), digits: 2 }],
      ['Excess over Statutory Minimum', 'Company - Statutory', { kind: 'validated-number', minor: BigInt(res.excessOverStatutoryCentavos), digits: 2 }]
    ] : []),
    ['BIR Tax Status', res.birTaxExempt ? 'Tax-Exempt (NIRC Sec. 32(B)(6)(a))' : 'Check status', '']
  ];
  const csv = CalculatorKit.serializeCsvWithBom(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'ph-ra7641-retirement-pay.csv');
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(messages.en.csvExported);
};

el('help').onclick = () => dialog.showModal();

const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages.en;
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summary);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };
}

initTranslations();
syncControlsFromState();
render();
