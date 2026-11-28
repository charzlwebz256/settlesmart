import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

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

// Renders each on-screen chart to an image and lays them out one per page,
// with its title and the key that explains the colours.
export async function exportChartsPdf(charts, rangeLabel) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let first = true;

  for (const chart of charts) {
    if (!chart.element) continue;
    const canvas = await html2canvas(chart.element, { backgroundColor: '#ffffff', scale: 2 });
    const dataUrl = canvas.toDataURL('image/png');

    if (!first) doc.addPage();
    first = false;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(20);
    doc.text(String(chart.title), 40, 52);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`Reporting period: ${rangeLabel}`, 40, 68);

    const width = 515;
    const ratio = canvas.height / canvas.width;
    const height = Math.min(width * ratio, 500);
    doc.addImage(dataUrl, 'PNG', 40, 84, width, height);

    doc.setFontSize(8);
    doc.setTextColor(130);
    const legend = doc.splitTextToSize(String(chart.legend || ''), width);
    doc.text(legend, 40, 84 + height + 14);
  }

  doc.save(`settlesmart-charts-${new Date().toISOString().slice(0, 10)}.pdf`);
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