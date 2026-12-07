// Parses a raw ITR-3 JSON object into a flat, safe structure
// for the ITR-3 tax engine and renderer.

function safeGet3(obj, path, fallback) {
  try {
    const parts = path.split('.');
    let val = obj;
    for (const p of parts) {
      if (val === undefined || val === null) return fallback;
      val = val[p];
    }
    return (val === undefined || val === null) ? fallback : val;
  } catch (e) {
    return fallback;
  }
}

function num3(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function parseITR3(rawData) {
  const itr3 = rawData.ITR.ITR3;

  const addr = safeGet3(itr3, 'PartA_GEN1.PersonalInfo.Address', {});
  const addressParts = [
    addr.ResidenceNo,
    addr.ResidenceName,
    addr.RoadOrStreet,
    addr.LocalityOrArea,
    addr.CityOrTownOrDistrict,
    addr.PinCode ? `- ${addr.PinCode}` : ''
  ].filter(Boolean);

  const personal = {
    firstName: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.AssesseeName.FirstName', ''),
    surName: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.AssesseeName.SurNameOrOrgName', ''),
    pan: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.PAN', ''),
    dob: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.DOB', ''),
    status: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.Status', 'I'),
    address: addressParts.join(', '),
    city: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.Address.CityOrTownOrDistrict', ''),
    pin: safeGet3(itr3, 'PartA_GEN1.PersonalInfo.Address.PinCode', '')
  };

  const filing = {
    assessmentYear: safeGet3(itr3, 'Form_ITR3.AssessmentYear', ''),
    residentialStatus: safeGet3(itr3, 'PartA_GEN1.FilingStatus.ResidentialStatus', ''),
    filingSection: safeGet3(itr3, 'PartA_GEN1.FilingStatus.ReturnFileSec', ''),
    dueDate: safeGet3(itr3, 'PartA_GEN1.FilingStatus.ItrFilingDueDate', ''),
    form10IEAEarlier: safeGet3(itr3, 'PartA_GEN1.FilingStatus.Form10IEAEarlierAYOldRegime', 'N'),
    form10IEACurr: safeGet3(itr3, 'PartA_GEN1.FilingStatus.F10IEACurrAYOldRegime', 'N'),
    liable44AB: safeGet3(itr3, 'PartA_GEN2.AuditInfo.LiableSec44ABflg', 'N')
  };

  // Business & Profession details
  const bp44ADList = safeGet3(itr3, 'PARTA_PL.NatOfBus44AD', []);
  const businessNames = Array.isArray(bp44ADList)
    ? bp44ADList.map(x => x.NameOfBusiness).filter(Boolean).join(', ')
    : '';

  const bp44AD = safeGet3(itr3, 'PARTA_PL.PersumptiveInc44AD', {});
  const turnover44AD = num3(bp44AD.GrsTrnOverOrReceipt);
  const presumptive44AD = num3(
    bp44AD.TotPersumptiveInc44AD ||
    safeGet3(itr3, 'ITR3ScheduleBP.BusinessIncOthThanSpec.DeemedProfitBusUs.Section44AD', 0)
  );
  const profitBeforeTaxPL = num3(safeGet3(itr3, 'PARTA_PL.DebitsToPL.PBT', 0));
  const busProfitGain = num3(
    safeGet3(itr3, 'PartB-TI.ProfBusGain.TotProfBusGain', 0) ||
    safeGet3(itr3, 'ITR3ScheduleBP.IncChrgUnHdProftGain', 0) ||
    presumptive44AD
  );

  // Other Sources details
  const osObj = safeGet3(itr3, 'ScheduleOS.IncOthThanOwnRaceHorse', {});
  const osItemsRaw = safeGet3(osObj, 'OthersInc.OthersIncDtls', []);
  const otherSourcesItems = Array.isArray(osItemsRaw)
    ? osItemsRaw
        .map(item => ({
          nature: item.OthNatOfInc || 'Other Income',
          amount: num3(item.OthAmount)
        }))
        .filter(item => item.amount !== 0)
    : [];

  const savingsInterest = num3(osObj.IntrstFrmSavingBank);
  const refundInterest = num3(osObj.IntrstFrmIncmTaxRefund);
  const termDepositInterest = num3(osObj.IntrstFrmTermDeposit);
  const otherInterest = num3(osObj.IntrstFrmOthers);
  const dividendGross = num3(osObj.DividendGross);
  const familyPension = num3(osObj.FamilyPension);
  const totalOtherSources = num3(
    safeGet3(itr3, 'PartB-TI.IncFromOS.TotIncFromOS', 0) ||
    safeGet3(itr3, 'ScheduleOS.TotOthSrcNoRaceHorse', 0)
  );

  // Capital Gains, Salary, House Property
  const salaryIncome = num3(safeGet3(itr3, 'PartB-TI.Salaries', 0));
  const hpIncome = num3(safeGet3(itr3, 'PartB-TI.IncomeFromHP', 0));
  const capGainsIncome = num3(safeGet3(itr3, 'PartB-TI.CapGain.TotalCapGains', 0));

  // Gross Total Income, Deductions, Total Income, Agriculture Income
  const grossTotalIncome = num3(safeGet3(itr3, 'PartB-TI.GrossTotalIncome', 0));
  const dedPartB = num3(safeGet3(itr3, 'PartB-TI.DeductionsUndSchVIADtl.PartBchapterVIA', 0));
  const dedPartC = num3(safeGet3(itr3, 'PartB-TI.DeductionsUndSchVIADtl.PartCchapterVIA', 0));
  const totalDeductions = num3(safeGet3(itr3, 'PartB-TI.DeductionsUndSchVIADtl.TotDeductUndSchVIA', 0));
  const totalIncome = num3(safeGet3(itr3, 'PartB-TI.TotalIncome', 0));
  const netAgriIncome = num3(
    safeGet3(itr3, 'PartB-TI.NetAgricultureIncomeOrOtherIncomeForRate', 0) ||
    safeGet3(itr3, 'ScheduleEI.NetAgriIncOrOthrIncRule7', 0)
  );
  const totalExemptInc = num3(safeGet3(itr3, 'ScheduleEI.TotalExemptInc', 0));

  // Tax Computation from JSON
  const taxTI = safeGet3(itr3, 'PartB_TTI.ComputationOfTaxLiability.TaxPayableOnTI', {});
  const intrstPay = safeGet3(itr3, 'PartB_TTI.ComputationOfTaxLiability.IntrstPay', {});
  const jsonTax = {
    aggregateIncome: num3(safeGet3(itr3, 'PartB-TI.AggregateIncome', 0)),
    taxAtNormalRatesOnAggrInc: num3(taxTI.TaxAtNormalRatesOnAggrInc),
    rebateOnAgriInc: num3(taxTI.RebateOnAgriInc),
    taxPayableOnTotInc: num3(taxTI.TaxPayableOnTotInc),
    taxAtSpecialRates: num3(taxTI.TaxAtSpecialRates),
    rebate87A: num3(taxTI.Rebate87A),
    taxPayableOnRebate: num3(taxTI.TaxPayableOnRebate),
    surcharge: num3(taxTI.TotalSurcharge),
    cess: num3(taxTI.EducationCess),
    grossTaxLiability: num3(taxTI.GrossTaxLiability),
    netTaxLiability: num3(safeGet3(itr3, 'PartB_TTI.ComputationOfTaxLiability.NetTaxLiability', 0)),
    interestPayable: num3(intrstPay.TotalIntrstPay),
    totalTaxAndInterest: num3(safeGet3(itr3, 'PartB_TTI.ComputationOfTaxLiability.AggregateTaxInterestLiability', 0))
  };

  // Taxes Paid & Refund / Balance
  const taxesPaidObj = safeGet3(itr3, 'PartB_TTI.TaxPaid.TaxesPaid', {});
  const taxPaid = {
    advanceTax: num3(taxesPaidObj.AdvanceTax),
    selfAssessmentTax: num3(taxesPaidObj.SelfAssessmentTax),
    tds: num3(taxesPaidObj.TDS),
    tcs: num3(taxesPaidObj.TCS),
    total: num3(taxesPaidObj.TotalTaxesPaid),
    balancePayable: num3(safeGet3(itr3, 'PartB_TTI.TaxPaid.BalTaxPayable', 0))
  };

  const refundDue = num3(safeGet3(itr3, 'PartB_TTI.Refund.RefundDue', 0));
  const rawBanks = safeGet3(itr3, 'PartB_TTI.Refund.BankAccountDtls.AddtnlBankDetails', []);
  const banks = Array.isArray(rawBanks)
    ? rawBanks.map(b => ({
        bankName: b.BankName || 'N/A',
        accountNo: b.BankAccountNo || 'N/A',
        ifsc: b.IFSCCode || 'N/A',
        accountType: b.AccountType || 'SB',
        useForRefund: String(b.UseForRefund || '').toLowerCase() === 'true'
      }))
    : [];

  // Partner firm & verification
  const rawFirms = safeGet3(itr3, 'ScheduleIF.PartnerFirmDetails', []);
  const firms = Array.isArray(rawFirms)
    ? rawFirms.map(f => ({
        firmName: f.FirmName || 'N/A',
        firmPAN: f.FirmPAN || '',
        profitSharePercent: num3(f.ProfitSharePercent),
        profitShareAmt: num3(f.ProfitShareAmt)
      }))
    : [];

  const verification = {
    place: safeGet3(itr3, 'Verification.Place', ''),
    date: safeGet3(itr3, 'Verification.Date', '')
  };

  return {
    personal,
    filing,
    business: {
      businessNames,
      turnover44AD,
      presumptive44AD,
      profitBeforeTaxPL,
      busProfitGain
    },
    otherSources: {
      savingsInterest,
      refundInterest,
      termDepositInterest,
      otherInterest,
      dividendGross,
      familyPension,
      items: otherSourcesItems,
      total: totalOtherSources
    },
    income: {
      salaryIncome,
      hpIncome,
      capGainsIncome,
      busProfitGain,
      totalOtherSources,
      grossTotalIncome,
      dedPartB,
      dedPartC,
      totalDeductions,
      totalIncome,
      netAgriIncome,
      totalExemptInc
    },
    jsonTax,
    taxPaid,
    refundDue,
    banks,
    firms,
    verification
  };
}
