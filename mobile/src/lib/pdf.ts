/** Receipts, invoices, payslips, certificates and report cards as A4 PDF files, opened in the phone's share screen. */
import { generatePDF } from 'react-native-html-to-pdf';
import Share from 'react-native-share';
import Config from 'react-native-config';
import { get } from '../api/client';
import { crest } from './crest';
import { fmtDate, fmtMoney, fmtMonth } from './format';

const esc = (v: any) => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
type Row = [string, any] | null | false;

const css = `
  @page { size: A4; margin: 0 }
  * { box-sizing: border-box }
  body { font-family: Roboto, Helvetica, Arial, sans-serif; color: #1b1d1c; font-size: 11pt; margin: 0; padding: 12mm }
  h1, h2, h3 { color: #3b1e6d; margin: 0 }
  .page { page-break-after: always } .page:last-child { page-break-after: auto }
  .head { display: flex; justify-content: space-between; gap: 8mm; border-bottom: 2px solid #4b2a86; padding-bottom: 4mm; margin-bottom: 5mm }
  .head h2 { font-size: 14pt } .doc { text-align: right; font-weight: bold; white-space: nowrap }
  .muted { color: #6b6a64; font-size: 9.5pt } .ar { font-family: 'Noto Naskh Arabic', 'Geeza Pro', serif; direction: rtl }
  table { width: 100%; border-collapse: collapse; margin-top: 4mm } td, th { border-bottom: 1px solid #e4e3dc; padding: 1.8mm 1.5mm; text-align: left; vertical-align: top }
  th { background: #f6f3fc; color: #4b2a86; font-size: 9.5pt } .num { text-align: right; white-space: nowrap } .strong td { font-weight: bold }
  .facts td:first-child { width: 34%; color: #6b6a64 } .big { font-size: 15pt; font-weight: bold }
  .sign { display: flex; justify-content: space-between; margin-top: 16mm; font-size: 10pt; text-align: center }
  .four { display: flex; justify-content: space-between; margin-top: 6mm } .four div { flex: 1 }
  .bad { color: #c0392b; font-weight: bold }
  .cert { border: 3px double #b8900f; padding: 12mm 10mm; text-align: center; min-height: 262mm } .cert img { height: 32mm }
`;
const page = (body: string) => `<div class="page">${body}</div>`;
const document = (body: string) =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${body}</body></html>`;
const head = (inst: any, title: string, code: any) =>
  `<div class="head"><div><h2>${esc(inst.name)}</h2><div class="muted">${esc(
    inst.address,
  )}</div><div class="muted">${esc(inst.phone)}</div></div><div class="doc">${esc(title)}<div class="muted">${esc(
    code,
  )}</div></div></div>`;
const facts = (rows: Row[]) =>
  `<table class="facts">${(rows.filter(Boolean) as [string, any][])
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v || '—')}</td></tr>`)
    .join('')}</table>`;
const line = (label: any, amount: string, strong = false) =>
  `<tr${strong ? ' class="strong"' : ''}><td>${esc(label)}</td><td class="num">${esc(amount)}</td></tr>`;
const sign = (...names: string[]) =>
  `<div class="sign">${names.map(n => `<span>________________<br>${esc(n)}</span>`).join('')}</div>`;

export async function sharePdf(body: string, name: string) {
  const fileName = name.replace(/[^\w-]+/g, '-');
  const { filePath } = await generatePDF({
    html: document(body),
    fileName,
    width: 595,
    height: 842,
    padding: 0,
    bgColor: '#FFFFFF',
  });
  await Share.open({ url: `file://${filePath}`, type: 'application/pdf', filename: fileName, failOnCancel: false });
}

export async function shareInvoice(id: number) {
  const d = await get(`finance/invoices/${id}/detail/`);
  const money = (v: any) => fmtMoney(v, d.institution.currency);
  await sharePdf(
    page(
      head(d.institution, 'FEE CHALLAN', d.invoice_no) +
        facts([
          ['Student', `${d.student.name} (${d.student.admission_no})`],
          ["Father's name", d.student.father_name],
          ['Class', d.student.section],
          ['Title', d.title],
          ['Issue / due date', `${fmtDate(d.issue_date)} / ${fmtDate(d.due_date)}`],
        ]) +
        `<table>${d.items.map((i: any) => line(i.description, money(i.amount))).join('')}${line(
          'Discount / scholarship',
          `− ${money(d.discount)}`,
        )}${line('Late fee', money(d.fine))}${line('Total payable', money(d.total), true)}${line(
          'Paid',
          money(d.paid),
        )}${line('Balance', money(d.balance), true)}</table>` +
        (d.institution.bank ? `<p class="muted" style="white-space:pre-wrap">${esc(d.institution.bank)}</p>` : '') +
        `<p class="muted">Status: ${esc(d.status_display)}</p>` +
        sign('Cashier'),
    ),
    `Invoice ${d.invoice_no}`,
  );
}

export async function shareReceipt(id: number) {
  const d = await get(`finance/payments/${id}/receipt/`);
  const c = d.institution.currency;
  await sharePdf(
    page(
      head(d.institution, 'PAYMENT RECEIPT', d.receipt_no) +
        `<p class="big">${esc(fmtMoney(d.amount, c))}</p>` +
        facts([
          ['Received from', `${d.invoice.student.name} (${d.invoice.student.admission_no})`],
          ['Against invoice', `${d.invoice.invoice_no} — ${d.invoice.title}`],
          ['Date', fmtDate(d.date)],
          ['Method', `${d.method}${d.reference ? ` · ${d.reference}` : ''}`],
          ['Remaining balance', fmtMoney(d.invoice.balance, c)],
          ['Status', d.status],
        ]) +
        '<p class="muted">JazakAllah khair for your payment.</p>' +
        sign(d.received_by || 'Accounts'),
    ),
    `Receipt ${d.receipt_no}`,
  );
}

export async function shareDonation(id: number) {
  const d = await get(`finance/donations/${id}/receipt/`);
  await sharePdf(
    page(
      head(d.institution, 'DONATION RECEIPT', d.receipt_no) +
        '<p class="ar" style="text-align:center;font-size:16pt">جزاكم الله خيراً</p>' +
        `<p class="big">${esc(fmtMoney(d.amount, d.institution.currency))}</p>` +
        facts([
          ['Donor', d.donor || 'Anonymous'],
          ['Fund', d.fund],
          ['Date', fmtDate(d.date)],
          ['Method', `${d.method}${d.reference ? ` · ${d.reference}` : ''}`],
          ['Notes', d.notes],
        ]) +
        '<p class="muted">Zakat and Sadaqah are kept in separate funds and spent only on eligible heads.</p>' +
        sign(d.received_by || 'Accounts'),
    ),
    `Donation ${d.receipt_no}`,
  );
}

export async function sharePayslip(id: number) {
  const d = await get(`finance/payslips/${id}/print/`);
  const e = d.employee;
  const money = (v: any) => fmtMoney(v, d.institution.currency);
  const parts: any[] = d.breakdown?.components || [];
  const label = (x: any) => (x.calculation === 'percent' ? `${x.title} (${Number(x.rate)}% of basic)` : x.title);
  const kind = (k: string) =>
    parts
      .filter(x => x.kind === k)
      .map(x => line(label(x), money(x.amount)))
      .join('');
  await sharePdf(
    page(
      head(d.institution, 'SALARY SLIP', fmtMonth(String(d.month).slice(0, 7))) +
        facts([
          ['Employee', `${e.name} (${e.employee_no})`],
          ['Designation', e.designation],
          ['Department', e.department],
          ['CNIC', e.cnic],
          ['Bank', e.bank],
          [
            'Attendance',
            `${d.present_days} present of ${d.working_days} working days · ${d.unpaid_leave_days} unpaid leave day(s)`,
          ],
        ]) +
        `<table><tr><th colspan="2">Earnings</th></tr>${line('Basic salary', money(d.basic))}${kind('allowance')}${
          Number(d.bonus) ? line('Bonus', money(d.bonus)) : ''
        }</table>` +
        `<table><tr><th colspan="2">Deductions</th></tr>${kind('deduction')}${line(
          `Absence / unpaid leave (${d.breakdown?.absent_days ?? 0} absent)`,
          money(d.absence_deduction),
        )}${line('Advance / qarz recovery', money(d.advance_deduction))}${
          Number(d.penalty_deduction) ? line('Absence fine', money(d.penalty_deduction)) : ''
        }</table>` +
        `<table>${line('Net salary', money(d.net), true)}</table>` +
        `<p class="muted">${esc(d.status)}${
          d.paid_on ? ` · paid ${fmtDate(d.paid_on)} via ${esc(d.method)}` : ''
        }</p>` +
        sign('Accountant', 'Employee'),
    ),
    `Payslip ${e.employee_no} ${String(d.month).slice(0, 7)}`,
  );
}

export async function shareCertificate(id: number) {
  const d = await get(`exams/certificates/${id}/print/`);
  const site = (Config.WEBSITE_URL || '').replace(/\/+$/, '');
  await sharePdf(
    page(
      `<div class="cert"><img src="${crest}">${
        d.is_revoked ? '<p class="bad">REVOKED</p>' : ''
      }<div class="ar" style="font-size:20pt;color:#4b2a86">بسم الله الرحمن الرحيم</div><div class="ar" style="font-size:16pt">${esc(
        d.institution.name_arabic,
      )}</div><h2>${esc(d.institution.name)}</h2>${
        d.institution.affiliation ? `<div class="muted">${esc(d.institution.affiliation)}</div>` : ''
      }<h1 style="margin:14mm 0 8mm">${esc(
        d.title,
      )}</h1><p>This is to certify that</p><h2 style="font-family:Georgia,serif;font-size:20pt">${esc(d.person)}</h2>${
        d.father_name ? `<p>son/daughter of ${esc(d.father_name)}</p>` : ''
      }<p>${esc(d.details)}</p>${d.grade ? `<p><b>Grade: ${esc(d.grade)}</b></p>` : ''}${sign(
        'Nazim-e-Taleemat',
        'Mohtamim',
      )}<p class="muted">Serial: ${esc(d.serial_no)} · Issued: ${fmtDate(d.issue_date)}</p><p class="muted">${
        site
          ? `Verify at ${esc(site)}/verify?code=${esc(d.verification_code)}`
          : `Verification code: ${esc(d.verification_code)}`
      }</p></div>`,
    ),
    `Certificate ${d.serial_no}`,
  );
}

/** `d` is the answer of exams/report-card/. */
export async function shareReportCard(d: any) {
  const { student: s, institution: inst } = d;
  await sharePdf(
    d.cards
      .map((c: any) => {
        const r = c.result;
        const figure = (k: string, v: any) => `<div><div class="muted">${k}</div><h2>${esc(v)}</h2></div>`;
        return page(
          `<div class="head"><div><h2>${esc(inst.name)}</h2><div class="muted">${esc(inst.address)}</div>${
            inst.affiliation ? `<div class="muted">Affiliated with ${esc(inst.affiliation)}</div>` : ''
          }</div><div class="ar">${esc(inst.name_arabic)}</div></div>` +
            `<h2 style="text-align:center">Result card — ${esc(
              c.exam.name,
            )}</h2><p class="muted" style="text-align:center">${esc(c.exam.kind)} · ${esc(c.exam.year)}</p>` +
            facts([
              ['Student', s.name],
              ["Father's name", s.father_name],
              ['Admission / roll no', `${s.admission_no} / ${s.roll_no || '—'}`],
              ['Class', c.section.label],
              ['Attendance', d.attendance_percentage === null ? '—' : `${d.attendance_percentage}%`],
            ]) +
            `<table><tr><th>Subject</th><th>Kitab</th><th class="num">Max</th><th class="num">Pass</th><th class="num">Obtained</th></tr>${r.subjects
              .map(
                (x: any) =>
                  `<tr><td>${esc(x.subject)}</td><td>${esc(x.book)}</td><td class="num">${esc(
                    x.max,
                  )}</td><td class="num">${esc(x.pass)}</td><td class="num${x.passed ? '' : ' bad'}">${esc(
                    x.absent ? 'Absent' : x.obtained ?? '—',
                  )}</td></tr>`,
              )
              .join('')}<tr class="strong"><td colspan="4">Total</td><td class="num">${esc(r.total)} / ${esc(
              r.max_total,
            )}</td></tr></table>` +
            `<div class="four">${figure('Percentage', `${r.percentage}%`)}${figure('Grade', r.grade)}${figure(
              'Position',
              r.position ? `${r.position} / ${c.class_size}` : '—',
            )}${figure('Result', r.result)}</div>` +
            (r.remarks ? `<p class="ar">${esc(r.remarks)}</p>` : '') +
            sign('Class teacher', 'Nazim-e-Taleemat', 'Mohtamim'),
        );
      })
      .join(''),
    `Report card ${s.admission_no}`,
  );
}
