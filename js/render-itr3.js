// Renders the ITR-3 computation sheet in the clean A4 "Statement of Income"
// layout without firm/consultant branding or sensitive ID digits.

function fmt3(num) {
  const n = Number(num) || 0;
  const neg = n < 0;
  const s = Math.abs(Math.round(n)).toLocaleString('en-IN');
  return neg ? '(' + s + ')' : s;
}

function fmtDate3(raw) {
  if (!raw) return '-';
  const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(raw);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${m[3]}-${months[parseInt(m[2], 10) - 1]}-${m[1]}`;
}

function row3(label, midAmt, finalAmt, opts) {
  opts = opts || {};
  if (opts.skipZero && (Number(midAmt) || 0) === 0 && (Number(finalAmt) || 0) === 0) {
    return '';
  }
  const indentCls = opts.indent2 ? 'indent2' : 'indent1';
  const styleCls = [opts.bold ? 'bold' : '', opts.italic ? 'italic' : ''].join(' ').trim();
  const midU = opts.midUnderline || '';
  const finU = opts.finalUnderline || '';
  const hasMid = midAmt !== null && midAmt !== undefined;
  const hasFin = finalAmt !== null && finalAmt !== undefined;

  return `<tr>
    <td class="desc ${indentCls} ${styleCls}">${label}</td>
    <td class="amt mid ${midU}">${hasMid ? fmt3(midAmt) : ''}</td>
    <td class="amt final ${finU}">${hasFin ? fmt3(finalAmt) : ''}</td>
  </tr>`;
}

function head3(label, finalAmt, underlineCls) {
  const amtCell = finalAmt !== undefined && finalAmt !== null
    ? `<td class="amt final ${underlineCls || ''}">${fmt3(finalAmt)}</td>`
    : `<td class="amt final"></td>`;
  return `<tr class="head-row">
    <td class="desc"><span class="bullet">&#9632;</span><span class="head-text">${label}</span></td>
    <td class="amt mid"></td>
    ${amtCell}
  </tr>`;
}

function renderComputationITR3(parsed, computed) {
  const container = document.getElementById('outputSection');
  if (!container) return;

  const fullName = `${parsed.personal.firstName} ${parsed.personal.surName}`.trim().toUpperCase() || 'N/A';

  const ayStart = parseInt(parsed.filing.assessmentYear, 10) || 2026;
  const ayLabel = `${ayStart}-${ayStart + 1}`;
  const pyLabel = `${ayStart - 1}-${ayStart}`;

  const statusText = parsed.personal.status === 'H' ? 'HUF' : 'Individual';
  const resText = parsed.filing.residentialStatus === 'RES'
    ? 'Resident'
    : (parsed.filing.residentialStatus || 'Resident');

  const cumulativeTotalIncome =
    (Number(parsed.income.totalIncome) || 0) + (Number(parsed.income.netAgriIncome) || 0);

  const osDetailRows = parsed.otherSources.items
    .map(item => row3(item.nature, item.amount, null, { indent2: true, skipZero: true }))
    .join('');

  const bankRows = parsed.banks.length > 0
    ? parsed.banks.map(b => `
        <tr>
          <td style="padding:5px 6px;border-bottom:1px solid #dcdcdc;">${b.bankName}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #dcdcdc;">${b.accountNo}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #dcdcdc;">${b.ifsc}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #dcdcdc;">${b.accountType}${b.useForRefund ? ' (Refund)' : ''}</td>
        </tr>
      `).join('')
    : `<tr><td colspan="4" style="padding:6px;text-align:center;color:#666;">No bank account details in return</td></tr>`;

  const firmNote = parsed.firms.length > 0
    ? `<div style="margin-top:14px;font-size:0.82rem;color:#222;">
        <strong>Firm Share of Profit (Schedule IF &mdash; Exempt u/s 10(2A)):</strong>
        ${parsed.firms.map(f => `${f.firmName} (${fmt3(f.profitShareAmt)})`).join('; ')}
       </div>`
    : '';

  container.innerHTML = `
    <div class="comp-sheet" id="printArea3" style="max-width:794px;margin:24px auto;padding:28px 34px;background:#fff;box-shadow:0 0 8px rgba(0,0,0,0.08);">
      <div class="ay-box-wrap"><div class="ay-box">A.Y.&nbsp;&nbsp;&nbsp;${ayLabel}</div></div>

      <table class="info-grid" style="width:100%;table-layout:fixed;margin-bottom:14px;">
        <colgroup>
          <col style="width:14%;">
          <col style="width:2%;">
          <col style="width:38%;">
          <col style="width:18%;">
          <col style="width:2%;">
          <col style="width:26%;">
        </colgroup>
        <tr>
          <td class="lbl">Name</td><td class="colon">:</td><td class="val"><strong>${fullName}</strong></td>
          <td class="lbl">Previous Year</td><td class="colon">:</td><td class="val">${pyLabel}</td>
        </tr>
        <tr>
          <td class="lbl" style="vertical-align:top;">Address</td><td class="colon" style="vertical-align:top;">:</td><td class="val" style="vertical-align:top;padding-right:12px;">${parsed.personal.address || '-'}</td>
          <td class="lbl" style="vertical-align:top;">PAN</td><td class="colon" style="vertical-align:top;">:</td><td class="val" style="vertical-align:top;"><strong>${parsed.personal.pan || '-'}</strong></td>
        </tr>
        <tr>
          <td class="lbl"></td><td></td><td class="val"></td>
          <td class="lbl">Date of Birth</td><td class="colon">:</td><td class="val">${fmtDate3(parsed.personal.dob)}</td>
        </tr>
        <tr>
          <td class="lbl"></td><td></td><td class="val"></td>
          <td class="lbl">Status</td><td class="colon">:</td><td class="val">${statusText} | ${resText}</td>
        </tr>
        <tr>
          <td class="lbl"></td><td></td><td class="val"></td>
          <td class="lbl">Tax Regime</td><td class="colon">:</td><td class="val">${computed.regimeLabel}</td>
        </tr>
      </table>

      <div class="statement-banner">Statement of Income (ITR-3)</div>
      <table class="col-headers" style="width:100%;table-layout:fixed;">
        <colgroup>
          <col style="width:68%;">
          <col style="width:16%;">
          <col style="width:16%;">
        </colgroup>
        <tr><td></td><td class="amt mid">Rs.</td><td class="amt final">Rs.</td></tr>
      </table>

      <table class="income-table" style="width:100%;table-layout:fixed;">
        <colgroup>
          <col style="width:68%;">
          <col style="width:16%;">
          <col style="width:16%;">
        </colgroup>
        ${parsed.income.salaryIncome !== 0 ? head3('Income from Salary', parsed.income.salaryIncome) : ''}
        ${parsed.income.hpIncome !== 0 ? head3('Income from House Property', parsed.income.hpIncome) : ''}

        ${head3('Profits and Gains of Business or Profession')}
        ${parsed.business.businessNames ? row3(`Business: ${parsed.business.businessNames}`, null, null, { indent2: true, italic: true }) : ''}
        ${row3('Turnover / Gross Receipts (Sec 44AD)', parsed.business.turnover44AD, null, { skipZero: true })}
        ${row3('Presumptive Income u/s 44AD', parsed.business.presumptive44AD, null, { skipZero: true })}
        ${row3('Profit before Tax (P&L)', parsed.business.profitBeforeTaxPL, null, { skipZero: true })}
        ${row3('Net Income from Business / Profession', null, parsed.income.busProfitGain, { italic: true })}

        ${parsed.income.capGainsIncome !== 0 ? head3('Capital Gains', parsed.income.capGainsIncome) : ''}

        ${head3('Income from Other Sources')}
        ${row3('Interest from Savings Bank', parsed.otherSources.savingsInterest, null, { indent2: true, skipZero: true })}
        ${row3('Interest on Income Tax Refund', parsed.otherSources.refundInterest, null, { indent2: true, skipZero: true })}
        ${row3('Interest from Term Deposits / Others', parsed.otherSources.termDepositInterest + parsed.otherSources.otherInterest, null, { indent2: true, skipZero: true })}
        ${row3('Dividend Income', parsed.otherSources.dividendGross, null, { indent2: true, skipZero: true })}
        ${row3('Family Pension', parsed.otherSources.familyPension, null, { indent2: true, skipZero: true })}
        ${osDetailRows}
        ${row3('Total Income from Other Sources', null, parsed.income.totalOtherSources)}

        ${row3('Gross Total Income', null, parsed.income.grossTotalIncome, { bold: true, finalUnderline: 'u-single' })}

        ${parsed.income.totalDeductions > 0 ? `<tr><td class="desc subhead" colspan="3">Less: Deductions under Chapter VI-A</td></tr>` : ''}
        ${row3('Part B Deductions', parsed.income.dedPartB, null, { indent2: true, skipZero: true })}
        ${row3('Part C Deductions', parsed.income.dedPartC, null, { indent2: true, skipZero: true })}
        ${parsed.income.totalDeductions > 0 ? row3('Total Chapter VI-A Deductions', parsed.income.totalDeductions, parsed.income.totalDeductions, { bold: true, midUnderline: 'u-single' }) : ''}

        ${parsed.income.netAgriIncome > 0 ? row3('Net Agricultural Income (Exempt / Rate Purpose)', parsed.income.netAgriIncome, null, { italic: true }) : ''}

        <tr class="head-row">
          <td class="desc"><span class="bullet">&#9632;</span><span class="head-text bold">Total Income</span></td>
          <td class="amt mid"></td>
          <td class="amt final u-double bold">${fmt3(cumulativeTotalIncome)}</td>
        </tr>

        ${computed.normalTaxOnAggr > 0 && parsed.income.netAgriIncome > 0 ? row3('Tax on Aggregate Income (Total + Agri)', null, computed.normalTaxOnAggr) : ''}
        ${computed.rebateOnAgri > 0 ? row3('Less: Rebate on Agricultural Income', null, computed.rebateOnAgri) : ''}
        ${row3('Tax on Total Income', null, computed.taxOnTotalInc)}
        ${row3('Less: Rebate u/s 87A', null, computed.rebate87A, { skipZero: true })}
        ${row3('Tax after Rebate', null, computed.taxAfterRebate, { finalUnderline: 'u-single' })}
        ${row3('Add: Surcharge', null, computed.surcharge, { skipZero: true })}
        ${row3('Add: Health &amp; Education Cess @ 4%', null, computed.cess)}
        ${row3('Gross Tax Liability', null, computed.grossTaxLiability, { bold: true, finalUnderline: 'u-single' })}
        ${row3('Net Tax Liability', null, computed.netTaxLiability, { bold: true })}
        ${row3('Add: Interest / Fee u/s 234A/B/C/F', null, computed.interestPayable, { skipZero: true })}
        ${row3('Total Tax &amp; Interest Payable', null, computed.totalTaxPlusInterest, { bold: true, finalUnderline: 'u-single' })}

        ${computed.totalTaxesPaid > 0 ? `<tr><td class="desc subhead" colspan="3">Less: Taxes Paid</td></tr>` : ''}
        ${row3('Advance Tax', parsed.taxPaid.advanceTax, null, { indent2: true, skipZero: true })}
        ${row3('Self-Assessment Tax', parsed.taxPaid.selfAssessmentTax, null, { indent2: true, skipZero: true })}
        ${row3('TDS', parsed.taxPaid.tds, null, { indent2: true, skipZero: true })}
        ${row3('TCS', parsed.taxPaid.tcs, null, { indent2: true, skipZero: true })}
        ${computed.totalTaxesPaid > 0 ? row3('Total Taxes Paid', parsed.taxPaid.total, computed.totalTaxesPaid, { bold: true, midUnderline: 'u-single' }) : ''}

        <tr class="head-row">
          <td class="desc"><span class="bullet">&#9632;</span><span class="head-text bold">${computed.refundDue > 0 ? 'Refund Due' : 'Balance Tax Payable'}</span></td>
          <td class="amt mid"></td>
          <td class="amt final u-double bold">${fmt3(computed.refundDue > 0 ? computed.refundDue : computed.balancePayable)}</td>
        </tr>
      </table>

      <div class="bank-section" style="margin-top:20px;">
        <div style="font-weight:bold;font-size:0.85rem;margin-bottom:6px;">Bank Accounts in India</div>
        <table style="width:100%;border-collapse:collapse;font-size:0.82rem;">
          <thead>
            <tr style="background:#f5f6fa;">
              <th style="border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;padding:5px 6px;">Bank Name</th>
              <th style="border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;padding:5px 6px;">Account No.</th>
              <th style="border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;padding:5px 6px;">IFSC</th>
              <th style="border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;padding:5px 6px;">Account Type</th>
            </tr>
          </thead>
          <tbody>
            ${bankRows}
          </tbody>
        </table>
      </div>

      ${firmNote}

      <div class="sign-block" style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:46px;">
        <div class="sign-left">
          <div>Date&nbsp;: ${fmtDate3(parsed.verification.date)}</div>
          <div>Place : ${parsed.verification.place || '-'}</div>
        </div>
        <div class="sign-right" style="text-align:right;">
          <div><strong>(${fullName})</strong></div>
          <div style="font-size:0.78rem;font-weight:normal;margin-top:2px;">Assessee</div>
        </div>
      </div>
    </div>

    <div class="no-print" style="margin-top:24px;text-align:center;">
      <button onclick="window.print()">Print / Save as PDF</button>
      <button onclick="location.reload()">Upload Another File</button>
    </div>
  `;
}
