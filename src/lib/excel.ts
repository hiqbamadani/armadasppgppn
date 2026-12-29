import * as XLSX from 'xlsx';
import type { ComplianceAlert, Expense, MaintenanceRecord, Vehicle } from '../types';
import { formatMonthLabel, getUrgencyDaysText, getUrgencyLabel } from './utils';

interface ExportMonthlyExcelOptions {
  monthKey: string;
  filterLabel: string;
  vehicles: Vehicle[];
  expenses: Expense[];
  maintenance: MaintenanceRecord[];
  alerts: ComplianceAlert[];
}

function applyColumnFormat(
  ws: XLSX.WorkSheet,
  colIndexes: number[],
  startRow1Based: number,
  endRow1Based: number,
  numFmt: string
) {
  for (let r = startRow1Based; r <= endRow1Based; r++) {
    for (const c of colIndexes) {
      const addr = XLSX.utils.encode_cell({ r: r - 1, c });
      const cell = ws[addr];
      if (cell && typeof cell.v === 'number') {
        cell.t = 'n';
        cell.z = numFmt;
      }
    }
  }
}

export function exportMonthlyReportToExcel({
  monthKey,
  filterLabel,
  vehicles,
  expenses,
  maintenance,
  alerts,
}: ExportMonthlyExcelOptions): string {
  const workbook = XLSX.utils.book_new();
  const monthLabel = formatMonthLabel(monthKey);

  // Scope strictly to the selected month
  const monthlyExpenses = expenses
    .filter((e) => e.monthKey === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date));
  const monthlyMaintenance = maintenance
    .filter((m) => m.date.startsWith(monthKey))
    .sort((a, b) => b.date.localeCompare(a.date));

  const sumByCategory = (list: Expense[], category: Expense['category']) =>
    list.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0);

  const totalBBM = sumByCategory(monthlyExpenses, 'BBM');
  const totalTol = sumByCategory(monthlyExpenses, 'Tol & Parkir');
  const totalService = sumByCategory(monthlyExpenses, 'Servis & Perbaikan');
  const totalParts = sumByCategory(monthlyExpenses, 'Suku Cadang & Ban');
  const totalTax = sumByCategory(monthlyExpenses, 'Pajak & STNK');
  const totalKir = sumByCategory(monthlyExpenses, 'Uji KIR');
  const totalOther = sumByCategory(monthlyExpenses, 'Lainnya');
  const totalAmount = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  // --- Sheet 1: Ringkasan Bulanan per Mobil ---
  const vehicleSummaryRows = vehicles.map((v, idx) => {
    const vExp = monthlyExpenses.filter((e) => e.vehicleId === v.id);
    const bbm = sumByCategory(vExp, 'BBM');
    const servis = sumByCategory(vExp, 'Servis & Perbaikan');
    const perawatan = sumByCategory(vExp, 'Suku Cadang & Ban');
    const tol = sumByCategory(vExp, 'Tol & Parkir');
    const pajak = sumByCategory(vExp, 'Pajak & STNK');
    const kir = sumByCategory(vExp, 'Uji KIR');
    const lainnya = sumByCategory(vExp, 'Lainnya');
    const total = vExp.reduce((sum, e) => sum + e.amount, 0);

    return {
      No: idx + 1,
      'Plat Nomor': v.plateNumber,
      'Merk / Model': v.brandModel,
      'Unit Dapur SPPG': v.sppgUnit,
      PIC: v.picName,
      Status: v.status,
      'Odometer (km)': v.odometer,
      'Biaya BBM (Rp)': bbm,
      'Biaya Service (Rp)': servis,
      'Perawatan & Suku Cadang (Rp)': perawatan,
      'Tol & Parkir (Rp)': tol,
      'Pajak & STNK (Rp)': pajak,
      'Uji KIR (Rp)': kir,
      'Lainnya (Rp)': lainnya,
      'Total Pengeluaran (Rp)': total,
      'Porsi (%)': totalAmount > 0 ? total / totalAmount : 0,
      'Jumlah Transaksi': vExp.length,
    };
  });

  const summaryHeader: (string | number)[][] = [
    ['LAPORAN PENGELUARAN BULANAN ARMADA SPPG'],
    [`Periode Laporan: ${monthLabel}`],
    [`Cakupan Data: ${filterLabel}`],
    ['Ringkasan Utama', 'Total Biaya BBM', 'Total Service', 'Total Perawatan & Suku Cadang', 'Total Pajak & KIR', 'Total Operasional Lain', 'Grand Total'],
    [
      `${vehicles.length} unit · ${monthlyExpenses.length} transaksi`,
      totalBBM,
      totalService,
      totalParts,
      totalTax + totalKir,
      totalTol + totalOther,
      totalAmount,
    ],
    [],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryHeader);
  XLSX.utils.sheet_add_json(wsSummary, vehicleSummaryRows, {
    origin: 'A7',
    skipHeader: false,
  });

  const totalRowNum = 7 + vehicleSummaryRows.length + 1;
  XLSX.utils.sheet_add_aoa(
    wsSummary,
    [
      [
        '',
        'TOTAL KESELURUHAN',
        '',
        '',
        '',
        '',
        '',
        totalBBM,
        totalService,
        totalParts,
        totalTol,
        totalTax,
        totalKir,
        totalOther,
        totalAmount,
        totalAmount > 0 ? 1 : 0,
        monthlyExpenses.length,
      ],
    ],
    { origin: `A${totalRowNum}` }
  );

  // Formatting numbers
  applyColumnFormat(wsSummary, [1, 2, 3, 4, 5, 6], 5, 5, '#,##0');
  applyColumnFormat(wsSummary, [6], 8, totalRowNum, '#,##0');
  applyColumnFormat(wsSummary, [7, 8, 9, 10, 11, 12, 13, 14], 8, totalRowNum, '#,##0');
  applyColumnFormat(wsSummary, [15], 8, totalRowNum, '0.0%');

  wsSummary['!cols'] = [
    { wch: 18 },
    { wch: 18 },
    { wch: 24 },
    { wch: 28 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 25 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 21 },
    { wch: 11 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsSummary, 'Ringkasan Bulanan');

  // --- Sheet 2: Rincian BBM ---
  const bbmExpenses = monthlyExpenses.filter((e) => e.category === 'BBM');
  const bbmRows = bbmExpenses.map((e, idx) => ({
    No: idx + 1,
    Tanggal: e.date,
    'Plat Nomor': e.plateNumber,
    'Unit Dapur SPPG': e.sppgUnit,
    'SPBU / Vendor': e.vendor || '-',
    'No. Nota / Struk': e.receiptNo || '-',
    'Odometer (km)': e.odometer,
    'Biaya BBM (Rp)': e.amount,
    Keterangan: e.description || '-',
  }));

  const wsBbm = XLSX.utils.json_to_sheet(
    bbmRows.length > 0
      ? bbmRows
      : [{ Info: `Belum ada pengeluaran BBM untuk periode ${monthLabel}.` }]
  );
  if (bbmRows.length > 0) {
    const bbmTotalRow = bbmRows.length + 2;
    XLSX.utils.sheet_add_aoa(
      wsBbm,
      [['', 'TOTAL BBM', '', '', '', '', '', totalBBM, `${bbmRows.length} transaksi`]],
      { origin: `A${bbmTotalRow}` }
    );
    applyColumnFormat(wsBbm, [6, 7], 2, bbmTotalRow, '#,##0');
  }
  wsBbm['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 15 },
    { wch: 24 },
    { wch: 26 },
    { wch: 18 },
    { wch: 14 },
    { wch: 16 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsBbm, 'Rincian BBM');

  // --- Sheet 3: Perawatan & Service ---
  const serviceMaintExpenses = monthlyExpenses.filter(
    (e) => e.category === 'Servis & Perbaikan' || e.category === 'Suku Cadang & Ban'
  );
  const maintCostRows = monthlyMaintenance.map((m, idx) => ({
    No: idx + 1,
    Tanggal: m.date,
    'Plat Nomor': m.plateNumber,
    'Unit Dapur SPPG': m.sppgUnit,
    'Jenis Kegiatan': m.recordType,
    Status: m.resultStatus,
    'Bengkel / Instansi': m.workshopOrAgency || '-',
    'Odometer (km)': m.odometer,
    'Jadwal Berikutnya': m.nextDueDate || '-',
    'Biaya (Rp)': m.cost,
    Catatan: m.notes || '-',
  }));

  const maintSheetHeader: (string | number)[][] = [
    [`RIWAYAT SERVIS, PERAWATAN & UJI KIR — ${monthLabel.toUpperCase()}`],
    [
      `Biaya Servis & Perbaikan (Pengeluaran):`,
      totalService,
      `Biaya Suku Cadang & Ban:`,
      totalParts,
      `Total Riwayat Log:`,
      monthlyMaintenance.reduce((s, m) => s + m.cost, 0),
    ],
    [],
  ];
  const wsMaint = XLSX.utils.aoa_to_sheet(maintSheetHeader);
  XLSX.utils.sheet_add_json(
    wsMaint,
    maintCostRows.length > 0
      ? maintCostRows
      : [{ Info: `Belum ada catatan riwayat servis/perawatan/KIR untuk periode ${monthLabel}.` }],
    { origin: 'A4', skipHeader: false }
  );
  applyColumnFormat(wsMaint, [1, 3, 5], 2, 2, '#,##0');
  if (maintCostRows.length > 0) {
    applyColumnFormat(wsMaint, [7, 9], 5, 4 + maintCostRows.length, '#,##0');
  }

  // Append related expense records below if any
  const serviceExpStart = 4 + Math.max(maintCostRows.length, 1) + 2;
  XLSX.utils.sheet_add_aoa(
    wsMaint,
    [[`RINCIAN PENGELUARAN SERVIS & SUKU CADANG (${serviceMaintExpenses.length} transaksi)`]],
    { origin: `A${serviceExpStart}` }
  );
  if (serviceMaintExpenses.length > 0) {
    const sExpRows = serviceMaintExpenses.map((e, idx) => ({
      No: idx + 1,
      Tanggal: e.date,
      'Plat Nomor': e.plateNumber,
      'Unit Dapur SPPG': e.sppgUnit,
      Kategori: e.category,
      'Bengkel / Vendor': e.vendor || '-',
      'No. Nota': e.receiptNo || '-',
      'Odometer (km)': e.odometer,
      'Biaya (Rp)': e.amount,
      Keterangan: e.description || '-',
    }));
    XLSX.utils.sheet_add_json(wsMaint, sExpRows, {
      origin: `A${serviceExpStart + 1}`,
      skipHeader: false,
    });
    applyColumnFormat(
      wsMaint,
      [7, 8],
      serviceExpStart + 2,
      serviceExpStart + 1 + sExpRows.length,
      '#,##0'
    );
  }

  wsMaint['!cols'] = [
    { wch: 24 },
    { wch: 15 },
    { wch: 22 },
    { wch: 22 },
    { wch: 20 },
    { wch: 16 },
    { wch: 24 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsMaint, 'Perawatan & Service');

  // --- Sheet 4: Semua Transaksi ---
  const detailRows = monthlyExpenses.map((e, idx) => ({
    No: idx + 1,
    Tanggal: e.date,
    'Plat Nomor': e.plateNumber,
    'Unit Dapur SPPG': e.sppgUnit,
    Kategori: e.category,
    'Nominal (Rp)': e.amount,
    'Odometer (km)': e.odometer,
    'Vendor / Bengkel / SPBU': e.vendor || '-',
    'No. Nota / Kwitansi': e.receiptNo || '-',
    Keterangan: e.description || '-',
  }));

  const wsDetail = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ Info: `Belum ada pengeluaran tercatat untuk periode ${monthLabel}.` }]
  );
  if (detailRows.length > 0) {
    const detTotalRow = detailRows.length + 2;
    XLSX.utils.sheet_add_aoa(
      wsDetail,
      [['', 'TOTAL PENGELUARAN', '', '', '', totalAmount, '', '', '', `${detailRows.length} transaksi`]],
      { origin: `A${detTotalRow}` }
    );
    applyColumnFormat(wsDetail, [5, 6], 2, detTotalRow, '#,##0');
  }
  wsDetail['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 15 },
    { wch: 24 },
    { wch: 19 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 18 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsDetail, 'Semua Transaksi');

  // --- Sheet 5: Jadwal Pajak & KIR ---
  const alertRows = alerts.map((a, idx) => ({
    No: idx + 1,
    'Plat Nomor': a.plateNumber,
    'Merk / Model': a.brandModel,
    'Unit Dapur SPPG': a.sppgUnit,
    PIC: a.picName,
    'No. HP PIC': a.picPhone || '-',
    'Jenis Kewajiban': a.kind,
    'Jatuh Tempo': a.dueDate,
    Status: getUrgencyLabel(a.urgency),
    'Sisa Waktu': getUrgencyDaysText(a.daysRemaining),
  }));

  const wsAlerts = XLSX.utils.json_to_sheet(
    alertRows.length > 0
      ? alertRows
      : [{ Info: 'Belum ada jadwal pajak atau KIR terdaftar.' }]
  );
  wsAlerts['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 22 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsAlerts, 'Jadwal Pajak & KIR');

  const safeFilterSlug = filterLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
  const filename = `Laporan-Pengeluaran-SPPG-${monthKey}${safeFilterSlug && safeFilterSlug !== 'semua-armada' ? `-${safeFilterSlug}` : ''}.xlsx`;

  XLSX.writeFile(workbook, filename);
  return filename;
}
