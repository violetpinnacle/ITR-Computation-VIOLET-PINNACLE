// Tax engine for ITR-3 — supports AY 2021-22 through AY 2026-27.
// Uses filing values when present and provides slab/rebate/cess/agri-relief calculations.

const ITR3_NEW_REGIME_CONFIG = {
  '2021-22': {
    slabs: [
      { upto: 250000, rate: 0 },
      { upto: 500000, rate: 0.05 },
      { upto: 750000, rate: 0.10 },
      { upto: 1000000, rate: 0.15 },
      { upto: 1250000, rate: 0.20 },
      { upto: 1500000, rate: 0.25 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 500000,
    rebateMax: 12500,
    marginalRelief: false
  },
  '2022-23': {
    slabs: [
      { upto: 250000, rate: 0 },
      { upto: 500000, rate: 0.05 },
      { upto: 750000, rate: 0.10 },
      { upto: 1000000, rate: 0.15 },
      { upto: 1250000, rate: 0.20 },
      { upto: 1500000, rate: 0.25 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 500000,
    rebateMax: 12500,
    marginalRelief: false
  },
  '2023-24': {
    slabs: [
      { upto: 300000, rate: 0 },
      { upto: 600000, rate: 0.05 },
      { upto: 900000, rate: 0.10 },
      { upto: 1200000, rate: 0.15 },
      { upto: 1500000, rate: 0.20 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 700000,
    rebateMax: 25000,
    marginalRelief: false
  },
  '2024-25': {
    slabs: [
      { upto: 300000, rate: 0 },
      { upto: 700000, rate: 0.05 },
      { upto: 1000000, rate: 0.10 },
      { upto: 1200000, rate: 0.15 },
      { upto: 1500000, rate: 0.20 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 700000,
    rebateMax: 25000,
    marginalRelief: false
  },
  '2025-26': {
    slabs: [
      { upto: 300000, rate: 0 },
      { upto: 700000, rate: 0.05 },
      { upto: 1000000, rate: 0.10 },
      { upto: 1200000, rate: 0.15 },
      { upto: 1500000, rate: 0.20 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 700000,
    rebateMax: 25000,
    marginalRelief: false
  },
  '2026-27': {
    slabs: [
      { upto: 400000, rate: 0 },
      { upto: 800000, rate: 0.05 },
      { upto: 1200000, rate: 0.10 },
      { upto: 1600000, rate: 0.15 },
      { upto: 2000000, rate: 0.20 },
      { upto: 2400000, rate: 0.25 },
      { upto: Infinity, rate: 0.30 }
    ],
    rebateLimit: 1200000,
    rebateMax: 60000,
    marginalRelief: true
  }
};

const ITR3_OLD_REGIME_CONFIG = {
  slabs: [
    { upto: 250000, rate: 0 },
    { upto: 500000, rate: 0.05 },
    { upto: 1000000, rate: 0.20 },
    { upto: Infinity, rate: 0.30 }
  ],
  rebateLimit: 500000,
  rebateMax: 12500,
  marginalRelief: false
};

function normalizeAY3(ayRaw) {
  const s = (ayRaw || '').toString().trim();
  const m4 = s.match(/^(\d{4})$/);
  if (m4) {
    const startYear = parseInt(m4[1], 10);
    const endYY = ((startYear + 1) % 100).toString().padStart(2, '0');
    return `${startYear}-${endYY}`;
  }
  const mRange = s.match(/^(\d{4})-(\d{2,4})$/);
  if (mRange) {
    const startYear = mRange[1];
    const endPart = mRange[2];
    const endYY = endPart.length === 4 ? endPart.slice(-2) : endPart;
    return `${startYear}-${endYY}`;
  }
  return s;
}

function calcSlabTax3(income, slabs) {
  let tax = 0;
  let lower = 0;
  for (const slab of slabs) {
    if (income > lower) {
      const part = Math.min(income, slab.upto) - lower;
      tax += part * slab.rate;
      lower = slab.upto;
    } else {
      break;
    }
  }
  return Math.round(tax);
}

function calcRebate87A3(totalIncome, taxBeforeRebate, cfg) {
  if (totalIncome <= cfg.rebateLimit) {
    return Math.min(taxBeforeRebate, cfg.rebateMax);
  }
  if (cfg.marginalRelief && taxBeforeRebate > (totalIncome - cfg.rebateLimit)) {
    return Math.max(0, taxBeforeRebate - (totalIncome - cfg.rebateLimit));
  }
  return 0;
}

function computeTaxITR3(parsed) {
  const ayKey = normalizeAY3(parsed.filing.assessmentYear);
  const isOldRegime =
    parsed.filing.form10IEAEarlier === 'Y' || parsed.filing.form10IEACurr === 'Y';
  const cfg = isOldRegime ? ITR3_OLD_REGIME_CONFIG : ITR3_NEW_REGIME_CONFIG[ayKey];

  if (!cfg) {
    return {
      error: true,
      message: `Assessment Year ${ayKey || '(unknown)'} is not supported. Supported: AY 2021-22 to AY 2026-27.`
    };
  }

  const totalIncome = parsed.income.totalIncome;
  const netAgri = parsed.income.netAgriIncome;
  const exAmt = isOldRegime ? 250000 : (cfg.slabs[0] ? cfg.slabs[0].upto : 250000);

  let normalTaxOnAggr = parsed.jsonTax.taxAtNormalRatesOnAggrInc;
  let rebateOnAgri = parsed.jsonTax.rebateOnAgriInc;
  let taxOnTotalInc = parsed.jsonTax.taxPayableOnTotInc;

  if (
    normalTaxOnAggr === 0 &&
    rebateOnAgri === 0 &&
    taxOnTotalInc === 0 &&
    totalIncome > 0
  ) {
    if (netAgri > 5000 && totalIncome > exAmt) {
      const agg = totalIncome + netAgri;
      normalTaxOnAggr = calcSlabTax3(agg, cfg.slabs);
      rebateOnAgri = calcSlabTax3(netAgri + exAmt, cfg.slabs);
      taxOnTotalInc = Math.max(0, normalTaxOnAggr - rebateOnAgri);
    } else {
      taxOnTotalInc = calcSlabTax3(totalIncome, cfg.slabs);
      normalTaxOnAggr = taxOnTotalInc;
    }
  }

  const rebate87A =
    parsed.jsonTax.rebate87A > 0
      ? parsed.jsonTax.rebate87A
      : calcRebate87A3(totalIncome, taxOnTotalInc, cfg);

  const taxAfterRebate =
    parsed.jsonTax.taxPayableOnRebate > 0 || parsed.jsonTax.rebate87A > 0
      ? parsed.jsonTax.taxPayableOnRebate
      : Math.max(0, taxOnTotalInc - rebate87A);

  const surcharge = parsed.jsonTax.surcharge;
  const cess =
    parsed.jsonTax.cess > 0
      ? parsed.jsonTax.cess
      : Math.round((taxAfterRebate + surcharge) * 0.04);

  const grossTaxLiability =
    parsed.jsonTax.grossTaxLiability > 0
      ? parsed.jsonTax.grossTaxLiability
      : taxAfterRebate + surcharge + cess;

  const netTaxLiability = parsed.jsonTax.netTaxLiability;
  const interestPayable = parsed.jsonTax.interestPayable;
  const totalTaxPlusInterest =
    parsed.jsonTax.totalTaxAndInterest > 0
      ? parsed.jsonTax.totalTaxAndInterest
      : netTaxLiability + interestPayable;

  const totalTaxesPaid = parsed.taxPaid.total;
  const diff = totalTaxesPaid - totalTaxPlusInterest;
  const refundDue =
    parsed.refundDue > 0 ? parsed.refundDue : (diff > 0 ? diff : 0);
  const balancePayable =
    parsed.taxPaid.balancePayable > 0
      ? parsed.taxPaid.balancePayable
      : (diff < 0 ? Math.abs(diff) : 0);

  return {
    assessmentYearUsed: ayKey,
    regimeLabel: isOldRegime ? 'Old Tax Regime' : 'New Tax Regime (u/s 115BAC)',
    normalTaxOnAggr,
    rebateOnAgri,
    taxOnTotalInc,
    rebate87A,
    taxAfterRebate,
    surcharge,
    cess,
    grossTaxLiability,
    netTaxLiability,
    interestPayable,
    totalTaxPlusInterest,
    totalTaxesPaid,
    refundDue,
    balancePayable
  };
}
