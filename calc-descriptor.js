'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "ph-retirement-ra7641",
  "revision": "2.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D",
    "E"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "PH",
    "jurisdiction": "PH",
    "taxYear": "2025-2026",
    "effectiveFrom": "1993-01-07",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Department of Labor and Employment (DOLE) / Bureau of Internal Revenue (BIR)",
    "officialUrl": "https://bwc.dole.gov.ph/",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Manila",
    "sources": [
      "Republic Act No. 7641 (Labor Code Art. 302, renumbered from Art. 287) — 22.5 days per credited year (15 + 5 SIL + 2.5 1/12 of 13th-month pay)",
      "DOLE Handbook on Workers' Statutory Monetary Benefits (monthly-to-daily divisors 313/12, 261/12, 365/12, 30)",
      "Republic Act No. 10757 (underground and surface mining workers optional age 50 / compulsory age 60)",
      "NIRC Sec. 32(B)(6)(a) (BIR tax exemption on statutory retirement pay)"
    ],
    "exclusions": [
      "Retail, service, and agricultural establishments regularly employing 10 or fewer workers are exempt from RA 7641",
      "Separation pay (Labor Code Art. 298/299) and SSS old-age pension are out of scope"
    ],
    "assumptions": [
      "Monetary amounts are computed in integer centavos (1 PHP = 100 centavos) with HALF_UP rounding",
      "15 days basic + 5 days SIL + 2.5 days 13th-month strictly conserve to referenceTotalCentavos",
      "Calendar service tenure uses completed anniversary months (feb29Policy: feb28); >= 6 extra months counts as +1 credited year once >= 5 actual years are met"
    ]
  },
  "ruleSets": [
    {
      "id": "ph-ra7641-1993-2026",
      "from": "1993-01-07",
      "toExclusive": "2027-01-01",
      "paramsRef": "phRa7641_2026"
    }
  ],
  "format": {
    "currency": "PHP",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "payType",
      "type": "enum",
      "options": [
        "monthly",
        "daily"
      ],
      "default": "monthly",
      "privacy": "public",
      "required": true
    },
    {
      "id": "salaryPhp",
      "type": "money",
      "min": "0",
      "max": "10000000000",
      "default": "35000",
      "allowGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "factorKey",
      "type": "enum",
      "options": [
        "313",
        "261",
        "365",
        "30"
      ],
      "default": "313",
      "privacy": "public",
      "required": true
    },
    {
      "id": "age",
      "type": "integer",
      "min": "18",
      "max": "100",
      "default": "60",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "tenureMode",
      "type": "enum",
      "options": [
        "years",
        "dates"
      ],
      "default": "years",
      "privacy": "public",
      "required": true
    },
    {
      "id": "years",
      "type": "integer",
      "min": "0",
      "max": "70",
      "default": "12",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "months",
      "type": "integer",
      "min": "0",
      "max": "11",
      "default": "7",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "hireDate",
      "type": "date",
      "default": "2013-05-01",
      "privacy": "private",
      "required": false
    },
    {
      "id": "retireDate",
      "type": "date",
      "default": "2025-12-01",
      "privacy": "private",
      "required": false
    },
    {
      "id": "isMiner",
      "type": "boolean",
      "default": false,
      "privacy": "public",
      "required": true
    },
    {
      "id": "exemptSmall",
      "type": "boolean",
      "default": false,
      "privacy": "public",
      "required": true
    },
    {
      "id": "customDays",
      "type": "decimal",
      "scale": 2,
      "min": "2250",
      "max": "36500",
      "default": "22.5",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "employeeName",
      "type": "text",
      "maxLength": 80,
      "default": "",
      "privacy": "private",
      "required": false
    },
    {
      "id": "companyName",
      "type": "text",
      "maxLength": 80,
      "default": "",
      "privacy": "private",
      "required": false
    }
  ],
  "params": {
    "phRa7641_2026": {
      "monthlyFactors": {
        "30": {
          "num": "1",
          "den": "30"
        },
        "261": {
          "num": "12",
          "den": "261"
        },
        "313": {
          "num": "12",
          "den": "313"
        },
        "365": {
          "num": "12",
          "den": "365"
        }
      },
      "minServiceYears": "5",
      "roundingMonthThreshold": "6",
      "privateOptionalAge": "60",
      "privateCompulsoryAge": "65",
      "minerOptionalAge": "50",
      "minerCompulsoryAge": "60",
      "basicDays": "15",
      "silDays": "5",
      "statutoryDaysTimes2": "45",
      "statutoryDaysHundredths": "2250"
    }
  },
  "nodes": [
    {
      "id": "isMonthly",
      "op": "logic.eq",
      "args": [
        "$in.payType",
        {
          "literal": "monthly"
        }
      ]
    },
    {
      "id": "factorNum",
      "op": "lookup.exact",
      "args": [
        "$p.monthlyFactors",
        "$in.factorKey"
      ],
      "field": "num"
    },
    {
      "id": "factorDen",
      "op": "lookup.exact",
      "args": [
        "$p.monthlyFactors",
        "$in.factorKey"
      ],
      "field": "den"
    },
    {
      "id": "monthlyDailyCentavos",
      "op": "math.mulDivRound",
      "args": [
        "$in.salaryPhp",
        "$n.factorNum",
        "$n.factorDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "dailyCentavos",
      "op": "logic.if",
      "args": [
        "$n.isMonthly",
        "$n.monthlyDailyCentavos",
        "$in.salaryPhp"
      ]
    },
    {
      "id": "isDatesMode",
      "op": "logic.eq",
      "args": [
        "$in.tenureMode",
        {
          "literal": "dates"
        }
      ]
    },
    {
      "id": "dateTenure",
      "op": "date.tenure",
      "args": [
        "$in.hireDate",
        "$in.retireDate"
      ],
      "feb29Policy": "feb28",
      "errorField": "retireDate"
    },
    {
      "id": "checkedYears",
      "op": "round.clamp",
      "args": [
        "$in.years"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "70"
      },
      "errorField": "years"
    },
    {
      "id": "checkedMonths",
      "op": "round.clamp",
      "args": [
        "$in.months"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "11"
      },
      "errorField": "months"
    },
    {
      "id": "actualYears",
      "op": "logic.if",
      "args": [
        "$n.isDatesMode",
        "$n.dateTenure.fullYears",
        "$n.checkedYears"
      ]
    },
    {
      "id": "actualMonths",
      "op": "logic.if",
      "args": [
        "$n.isDatesMode",
        "$n.dateTenure.remMonths",
        "$n.checkedMonths"
      ]
    },
    {
      "id": "actualDays",
      "op": "logic.if",
      "args": [
        "$n.isDatesMode",
        "$n.dateTenure.remDays",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "meetsTenure",
      "op": "logic.gte",
      "args": [
        "$n.actualYears",
        "$p.minServiceYears"
      ]
    },
    {
      "id": "roundedUpBySixMonths",
      "op": "logic.gte",
      "args": [
        "$n.actualMonths",
        "$p.roundingMonthThreshold"
      ]
    },
    {
      "id": "roundingBonusYear",
      "op": "logic.if",
      "args": [
        "$n.roundedUpBySixMonths",
        {
          "int": "1"
        },
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "creditedYears",
      "op": "math.add",
      "args": [
        "$n.actualYears",
        "$n.roundingBonusYear"
      ]
    },
    {
      "id": "optionalAge",
      "op": "logic.if",
      "args": [
        "$in.isMiner",
        "$p.minerOptionalAge",
        "$p.privateOptionalAge"
      ]
    },
    {
      "id": "compulsoryAge",
      "op": "logic.if",
      "args": [
        "$in.isMiner",
        "$p.minerCompulsoryAge",
        "$p.privateCompulsoryAge"
      ]
    },
    {
      "id": "meetsAge",
      "op": "logic.gte",
      "args": [
        "$in.age",
        "$n.optionalAge"
      ]
    },
    {
      "id": "meetsCompulsoryAge",
      "op": "logic.gte",
      "args": [
        "$in.age",
        "$n.compulsoryAge"
      ]
    },
    {
      "id": "nonCompulsoryType",
      "op": "logic.if",
      "args": [
        "$n.meetsAge",
        {
          "literal": "optional"
        },
        {
          "literal": "underage"
        }
      ]
    },
    {
      "id": "retirementType",
      "op": "logic.if",
      "args": [
        "$n.meetsCompulsoryAge",
        {
          "literal": "compulsory"
        },
        "$n.nonCompulsoryType"
      ]
    },
    {
      "id": "coveredEmployer",
      "op": "logic.not",
      "args": [
        "$in.exemptSmall"
      ]
    },
    {
      "id": "eligibleAgeTenure",
      "op": "logic.and",
      "args": [
        "$n.meetsTenure",
        "$n.meetsAge"
      ]
    },
    {
      "id": "statutoryEligible",
      "op": "logic.and",
      "args": [
        "$n.coveredEmployer",
        "$n.eligibleAgeTenure"
      ]
    },
    {
      "id": "birTaxExempt",
      "op": "logic.and",
      "args": [
        "$n.statutoryEligible",
        {
          "literal": true
        }
      ]
    },
    {
      "id": "dailyTimesCredited",
      "op": "math.mul",
      "args": [
        "$n.dailyCentavos",
        "$n.creditedYears"
      ]
    },
    {
      "id": "referenceTotalCentavos",
      "op": "math.mulDivRound",
      "args": [
        "$n.dailyTimesCredited",
        "$p.statutoryDaysTimes2",
        {
          "int": "2"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "base15Centavos",
      "op": "math.mul",
      "args": [
        "$n.dailyTimesCredited",
        "$p.basicDays"
      ]
    },
    {
      "id": "sil5Centavos",
      "op": "math.mul",
      "args": [
        "$n.dailyTimesCredited",
        "$p.silDays"
      ]
    },
    {
      "id": "basePlusSilCentavos",
      "op": "math.add",
      "args": [
        "$n.base15Centavos",
        "$n.sil5Centavos"
      ]
    },
    {
      "id": "thirteenth25Centavos",
      "op": "math.sub",
      "args": [
        "$n.referenceTotalCentavos",
        "$n.basePlusSilCentavos"
      ]
    },
    {
      "id": "statutoryTotalCentavos",
      "op": "logic.if",
      "args": [
        "$n.statutoryEligible",
        "$n.referenceTotalCentavos",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "hasCustomRate",
      "op": "logic.gt",
      "args": [
        "$in.customDays",
        "$p.statutoryDaysHundredths"
      ]
    },
    {
      "id": "companyTotalCentavos",
      "op": "math.mulDivRound",
      "args": [
        "$n.dailyTimesCredited",
        "$in.customDays",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "rawExcessCentavos",
      "op": "math.sub",
      "args": [
        "$n.companyTotalCentavos",
        "$n.referenceTotalCentavos"
      ]
    },
    {
      "id": "excessOverStatutoryCentavos",
      "op": "math.max",
      "args": [
        "$n.rawExcessCentavos",
        {
          "int": "0"
        }
      ]
    }
  ],
  "outputs": [
    {
      "id": "dailyCentavos",
      "ref": "$n.dailyCentavos",
      "type": "money"
    },
    {
      "id": "actualYears",
      "ref": "$n.actualYears",
      "type": "integer",
      "unit": "years"
    },
    {
      "id": "actualMonths",
      "ref": "$n.actualMonths",
      "type": "integer",
      "unit": "months"
    },
    {
      "id": "actualDays",
      "ref": "$n.actualDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "roundedUpBySixMonths",
      "ref": "$n.roundedUpBySixMonths",
      "type": "boolean"
    },
    {
      "id": "creditedYears",
      "ref": "$n.creditedYears",
      "type": "integer",
      "unit": "years"
    },
    {
      "id": "optionalAge",
      "ref": "$n.optionalAge",
      "type": "integer",
      "unit": "years"
    },
    {
      "id": "compulsoryAge",
      "ref": "$n.compulsoryAge",
      "type": "integer",
      "unit": "years"
    },
    {
      "id": "meetsTenure",
      "ref": "$n.meetsTenure",
      "type": "boolean"
    },
    {
      "id": "meetsAge",
      "ref": "$n.meetsAge",
      "type": "boolean"
    },
    {
      "id": "meetsCompulsoryAge",
      "ref": "$n.meetsCompulsoryAge",
      "type": "boolean"
    },
    {
      "id": "retirementType",
      "ref": "$n.retirementType",
      "type": "string"
    },
    {
      "id": "coveredEmployer",
      "ref": "$n.coveredEmployer",
      "type": "boolean"
    },
    {
      "id": "statutoryEligible",
      "ref": "$n.statutoryEligible",
      "type": "boolean"
    },
    {
      "id": "birTaxExempt",
      "ref": "$n.birTaxExempt",
      "type": "boolean"
    },
    {
      "id": "base15Centavos",
      "ref": "$n.base15Centavos",
      "type": "money"
    },
    {
      "id": "sil5Centavos",
      "ref": "$n.sil5Centavos",
      "type": "money"
    },
    {
      "id": "thirteenth25Centavos",
      "ref": "$n.thirteenth25Centavos",
      "type": "money"
    },
    {
      "id": "referenceTotalCentavos",
      "ref": "$n.referenceTotalCentavos",
      "type": "money"
    },
    {
      "id": "statutoryTotalCentavos",
      "ref": "$n.statutoryTotalCentavos",
      "type": "money"
    },
    {
      "id": "hasCustomRate",
      "ref": "$n.hasCustomRate",
      "type": "boolean"
    },
    {
      "id": "companyTotalCentavos",
      "ref": "$n.companyTotalCentavos",
      "type": "money"
    },
    {
      "id": "excessOverStatutoryCentavos",
      "ref": "$n.excessOverStatutoryCentavos",
      "type": "money"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "statutoryTotalCentavos",
          "dailyCentavos",
          "creditedYears"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "input",
      "result"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "PH-RA7641-SPOT-01-DAILY-1000-10Y",
      "PH-RA7641-SPOT-02-DAILY-1000-5Y6M",
      "PH-RA7641-SPOT-03-DAILY-1000-5Y5M",
      "PH-RA7641-SPOT-04-INELIGIBLE-4Y11M",
      "PH-RA7641-SPOT-05-COMPULSORY-65-20Y",
      "PH-RA7641-MONTHLY-35K-313-12Y7M",
      "PH-RA7641-MONTHLY-45K-261-15Y",
      "PH-RA7641-DATE-LEAP-ANNIVERSARY-FIXED",
      "PH-RA7641-DATE-MONTHEND-ROLL-FIXED"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
