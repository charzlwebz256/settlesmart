import jsPDF from 'jspdf';

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// rows: [{ metric, value, change, period, definition }]
export function exportCsv(rows, rangeLabel) {
  const header = ['Metric', 'Value', 'Change', 'Period', 'What it measures'];
  const lines = [header, ...rows.map((r) => [r.metric, r.value, r.change, r.period, r.definition])];
  const csv = lines
    .map((cells) =>
      cells
        .map((cell) => {
          const text = String(cell ?? '').replace(/"/g, '""');
          return `"${text}"`;
        })
        .join(',')
    )
    .join('\r\n');
  download(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }), `settlesmart-analytics-${rangeLabel}.csv`);
}

export function exportPdf(rows, rangeLabel) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const left = 40;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('SettleSmart Canada — Analytics', left, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(`Reporting period: ${rangeLabel} · generated ${new Date().toLocaleString('en-CA')}`, left, y);
  y += 24;

  doc.setTextColor(20);
  rows.forEach((row) => {
    if (y > 780) {
      doc.addPage();
      y = 52;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(String(row.metric), left, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(row.value), left + 300, y);
    doc.setTextColor(110);
    doc.text(String(row.change || '—'), left + 390, y);
    doc.setTextColor(20);
    y += 13;
    doc.setFontSize(8);
    doc.setTextColor(130);
    const definition = doc.splitTextToSize(String(row.definition || ''), 500);
    doc.text(definition, left, y);
    y += definition.length * 10 + 8;
    doc.setFontSize(10);
    doc.setTextColor(20);
  });

  doc.save(`settlesmart-analytics-${rangeLabel}.pdf`);
}