# PH RA 7641 Retirement Pay

An offline-first calculator for **Philippines statutory retirement pay** under **Republic Act No. 7641** (Article 302 of the Labor Code of the Philippines).

## What It Calculates

- **22.5-Day Statutory Formula (`15 + 5 + 2.5`)**:
  - **15 days** latest basic salary
  - **5 days** Service Incentive Leave (SIL)
  - **2.5 days** (1/12 of 13th-month pay)
- **Daily Rate Conversion**: Supports direct daily rates or monthly basic salary with standard DOLE factors (`313/12`, `261/12`, `365/12`, or `30`).
- **6-Month Rounding & 5-Year Minimum Tenure**: Computes service tenure from completed years/months or exact hire/retirement dates (`Date.UTC`), rounding fractions of **≥ 6 months** up to one full year once the **5-year** minimum service threshold is met.
- **Eligibility & Exceptions**: Checks standard private-sector retirement age (**60 optional / 65 compulsory**), underground/surface mining exception (**50 / 60** under RA 10757), small retail/service/agricultural exemption (**≤ 10 regular employees**), and optional company/CBA plan comparison.
- **BIR Tax Exemption Check**: Flags statutory tax exemption under **NIRC Sec. 32(B)(6)(a)**.
- **A4 Computation Sheet & CSV Export**: Clean A4 print layout (`@media print`), plain-text summary copy, and UTF-8 CSV export.

## Privacy & Offline Use

All calculations run 100% locally in your browser with zero external requests or tracking of salary/personal inputs. Download the portable `offline.html` file for permanent offline use.

## Disclaimer

For local estimation and reference only. Does not constitute official legal, DOLE, or BIR tax advice.

## License

[MIT License](./LICENSE) · © 2026 TaiOne
