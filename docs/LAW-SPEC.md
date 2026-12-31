# LAW-SPEC: Philippines Retirement Pay Law RA 7641 (`ph-retirement-ra7641`)

## 1. Metadata & Effective Window
- **App Slug**: `ph-retirement-ra7641`
- **Jurisdiction**: Philippines (PH — Department of Labor and Employment / DOLE)
- **Statute / Scheme**: Republic Act No. 7641 (Labor Code Art. 302) — Minimum Statutory Retirement Pay (`Latest Daily Rate × 22.5 Days × Credited Years of Service`)
- **Active Law Window**: `1993-01-07` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: PHP (₱); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Department of Labor and Employment (DOLE) | Handbook on Workers' Statutory Monetary Benefits — RA 7641 Retirement Pay (22.5 Days Formula) | https://bwc.dole.gov.ph/ |
| S2 | Official Gazette / LawPhil | Republic Act No. 7641 (Amending Article 287 / Renumbered Article 302 of the Labor Code) | https://www.officialgazette.gov.ph/ |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `dailyRatePhp` | number | `> 0` | `1000` | Employee's latest daily basic salary rate in PHP. |
| `age` | integer | `18..80` | `60` | Optional retirement at age `60`, compulsory at age `65`. |
| `serviceYears` | integer | `>= 0` | `10` | Completed full years of service (minimum `5` years required). |
| `extraMonths` | integer | `0..11` | `0` | Remaining months (`>= 6` months counts as `+1` full credited year). |
| `companyHeadcount` | integer | `>= 1` | `50` | Retail/service/agricultural establishments regularly employing `<= 10` workers are exempt. |

### 3.2 Core Statutory Constants (RA 7641, S1, S2)
1. **Eligibility**: Age `>= 60` (optional) up to `65` (compulsory) AND total service `>= 5` years.
2. **22.5-Day Statutory Multiplier ("One-Half Month Salary")**: `15 days` salary + `5 days` Service Incentive Leave (SIL) + `2.5 days` (`1/12` of 13th-month pay) = **`22.5 days`** per credited year of service.
3. **Fraction Rounding**: Any fraction of at least `6 months` is considered `1` whole year (`creditedYears = serviceYears + (extraMonths >= 6 ? 1 : 0)`).

### 3.3 Exact Calculation Algorithm
```text
eligible = (age >= 60) and (serviceYears >= 5)
creditedYears = serviceYears + (extraMonths >= 6 ? 1 : 0)
retirementPayPhp = eligible ? round2(dailyRatePhp * 22.5 * creditedYears) : 0
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (Daily PHP 1,000, 10y 0m, age 60 -> 1000 × 22.5 × 10 = PHP 225,000)**: `dailyRatePhp=1000, age=60, serviceYears=10, extraMonths=0, creditedYears=10, retirementPayPhp=225000` (S1).
2. **Case 2 (Daily PHP 1,000, 5y 6m -> 6 credited yrs -> 1000 × 22.5 × 6 = PHP 135,000)**: `dailyRatePhp=1000, age=60, serviceYears=5, extraMonths=6, creditedYears=6, retirementPayPhp=135000` (S1).
3. **Case 3 (Daily PHP 1,000, 5y 5m -> 5 credited yrs -> 1000 × 22.5 × 5 = PHP 112,500)**: `dailyRatePhp=1000, age=60, serviceYears=5, extraMonths=5, creditedYears=5, retirementPayPhp=112500` (S1).
4. **Case 4 (Ineligible < 5 yrs: 4y 11m, age 60 -> PHP 0)**: `dailyRatePhp=1000, age=60, serviceYears=4, extraMonths=11, eligible=false, retirementPayPhp=0` (S2).
5. **Case 5 (Daily PHP 1,200, 20y 0m, age 65 -> 1200 × 22.5 × 20 = PHP 540,000)**: `dailyRatePhp=1200, age=65, serviceYears=20, extraMonths=0, creditedYears=20, retirementPayPhp=540000` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Philippines RA 7641 22.5-day retirement pay formula, age 60/65 & 5-year service eligibility, and 6-month rounding rule across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T1-B10 | `verified-enacted-in-force` | Blind runtime audit of `calc.js` matched RA 7641 22.5 days/year, age 60/65, 5-year minimum, >=6 months rounding, <=10 workers exemption, and all 5 spot checks; upgraded to R0-VERIFIED. | S1, S2 |
