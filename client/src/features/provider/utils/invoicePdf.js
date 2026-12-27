// One A4 page, using the standard PDF fonts for searchable amounts and references.
const money = new Intl.NumberFormat('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric',
});
const amount = value => Number.isFinite(value) ? `BDT ${money.format(value)}` : '-';
const date = value => value && Number.isFinite(Date.parse(value)) ? dates.format(new Date(value)) : '-';
const ink = '0.08 0.23 0.20';
const green = '0.03 0.45 0.37';
const muted = '0.31 0.41 0.38';
const white = '1 1 1';

function makePdf(content, nameImage) {
  // Blob sizes give byte offsets even when the optional name image is binary.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842]
      /Resources << /Font << /F1 4 0 R /F2 5 0 R >> ${nameImage ? '/XObject << /Name 7 0 R >>' : ''} >>
      /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  if (nameImage) {
    objects.push(new Blob([
      `<< /Type /XObject /Subtype /Image /Width 1500 /Height 84 /ColorSpace /DeviceRGB
        /BitsPerComponent 8 /Filter /DCTDecode /Length ${nameImage.length} >>\nstream\n`,
      nameImage, '\nendstream',
    ]));
  }
  const parts = ['%PDF-1.4\n'];
  let offset = parts[0].length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, index) => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
    const part = new Blob([`${index + 1} 0 obj\n`, object, '\nendobj\n']);
    parts.push(part);
    offset += part.size;
  });
  parts.push(xref, `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

function invoicePage({ invoice, ledger, providerName }) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const commands = [];
  function rect(x, y, w, h, color) {
    commands.push(`${color} rg ${x} ${842 - y - h} ${w} ${h} re f`);
  }
  function text(value, x, y, size = 12, bold = false, color = ink, right = false, maxWidth = 500) {
    const label = String(value).replace(/[^ -~]/g, ' ');
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    const width = ctx.measureText(label).width;
    const scale = Math.min(1, maxWidth / width);
    const left = right ? x - width * scale : x;
    const safe = label.replace(/[()\\]/g, '\\$&');
    commands.push(`BT ${color} rg /${bold ? 'F2' : 'F1'} ${size} Tf ${scale * 100} Tz ${left} ${842 - y} Td (${safe}) Tj ET`);
  }
  function row(label, value, y) {
    text(label, 58, y, 12, false, muted);
    text(value, 537, y, 12, true, ink, true, 250);
    rect(46, y + 13, 503, 0.65, '0.86 0.91 0.89');
  }

  const trip = invoice || ledger;
  rect(0, 0, 595, 5, green);
  rect(46, 39, 31, 31, green);
  rect(59, 45, 5, 19, white);
  rect(52, 52, 19, 5, white);
  text('RapidRescue', 87, 62, 21, true);
  text('PROVIDER COPY', 549, 59, 10, true, green, true);
  text('Ambulance trip invoice', 46, 122, 26, true);
  text(trip.invoiceNumber, 549, 120, 13, true, green, true, 196);
  text('SERVICE PROVIDER', 46, 166, 10, true, muted);

  // Let the browser shape Bengali and other names outside Helvetica's character set.
  const name = providerName || '-';
  let nameImage;
  if (/[^ -~]/.test(name)) {
    canvas.width = 1500;
    canvas.height = 84;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#143c34';
    ctx.font = 'bold 45px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText(name, 0, 57, 1490);
    const bytes = atob(canvas.toDataURL('image/jpeg', 0.98).split(',')[1]);
    nameImage = Uint8Array.from(bytes, char => char.charCodeAt(0));
    commands.push('q 500 0 0 28 46 640 cm /Name Do Q');
  } else {
    text(name, 46, 193, 15, true);
  }

  rect(46, 223, 503, 70, '0.93 0.97 0.95');
  const fields = [
    [59, invoice?.issuedAt ? 'ISSUED' : 'LEDGER DATE', date(invoice?.issuedAt || ledger?.createdAt)],
    [222, 'COLLECTION', invoice?.paymentMethod || ledger?.collectionMethod || 'Not selected'],
    [399, 'TRIP PAYMENT', invoice?.paymentStatus || (ledger ? 'PAID' : '-')],
  ];
  for (const [x, title, value] of fields) {
    text(title, x, 249, 10, true, muted);
    text(value, x, 274, 13, true, ink, false, 135);
  }
  text('Fare breakdown', 46, 339, 16, true);
  row('Gross trip fare', amount(invoice?.finalTotalTaka ?? ledger?.grossTaka), 374);
  row('Platform commission', amount(trip.platformCommissionTaka), 414);
  rect(46, 440, 503, 52, ink);
  text('Provider share', 58, 472, 14, true, white);
  text(amount(trip.providerNetTaka), 537, 473, 17, true, white, true, 260);

  if (ledger) {
    const commission = ledger.settlementDirection === 'PROVIDER_OWES_PLATFORM';
    text('Settlement', 46, 541, 16, true);
    text(ledger.settlementStatus, 549, 541, 11, true, green, true);
    row('Direction', commission ? 'Provider to RapidRescue' : 'RapidRescue to provider', 578);
    row('Already settled', amount(ledger.settledTaka), 618);
    row(commission ? 'Commission remaining' : 'Payout remaining', amount(ledger.remainingTaka), 658);
  } else {
    text('Trip payment', 46, 541, 16, true);
    row('Payment date', date(invoice.paidAt), 578);
  }
  rect(46, 743, 503, 1, green);
  text('For provider records. Trip payment and provider settlement are tracked separately.', 46, 767, 10, false, muted);
  text('RapidRescue', 46, 798, 10, true, green);
  text(`Exported ${dates.format(new Date())}  /  Bangladesh time`, 549, 798, 10, false, muted, true);
  return makePdf(commands.join('\n'), nameImage);
}

export function downloadInvoicePdf(details) {
  const number = details.invoice?.invoiceNumber || details.ledger.invoiceNumber;
  const link = document.createElement('a');
  link.download = `RapidRescue-Invoice-${number.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  link.href = URL.createObjectURL(invoicePage(details));
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}
