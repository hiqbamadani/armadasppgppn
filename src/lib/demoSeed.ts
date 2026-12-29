import { addDays, format, subDays } from 'date-fns';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

function isoOffset(days: number): string {
  const base = new Date();
  const target = days >= 0 ? addDays(base, days) : subDays(base, Math.abs(days));
  return format(target, 'yyyy-MM-dd');
}

/**
 * Seeds exactly 10 sample operational documents (4 vehicles + 4 expenses + 2 maintenance/KIR)
 * in two ordered batches so Firestore security rule `exists()` checks see committed vehicles.
 * Guarded by explicit user action and the `demoSeeded` flag on `/users/{uid}`.
 */
export async function seedSampleFleetData(uid: string, displayName: string): Promise<void> {
  const nowMonth = format(new Date(), 'yyyy-MM');
  const todayIso = isoOffset(0);
  const dMinus2 = isoOffset(-2);
  const dMinus5 = isoOffset(-5);
  const dMinus7 = isoOffset(-7);

  // Batch 1: Vehicles (4 docs) + User workspace sentinel update
  const vehicles = [
    {
      id: `veh-demo-1-${uid.slice(0, 6)}`,
      ownerId: uid,
      plateNumber: 'D 8412 SPG',
      brandModel: 'Daihatsu Gran Max BV 1.3',
      year: 2023,
      vehicleType: 'Blind Van',
      sppgUnit: 'SPPG Kec. Sukajadi',
      picName: 'Budi Santoso',
      picPhone: '0812-8834-1021',
      loanDate: isoOffset(-180),
      status: 'Aktif',
      odometer: 42350,
      taxAnnualDue: isoOffset(-4), // Terlambat 4 hari
      tax5YearDue: isoOffset(420),
      kirRequired: true,
      kirDue: isoOffset(9), // Segera 9 hari lagi
      notes: 'Unit distribusi ompreng pagi dan siang wilayah Sukajadi.',
    },
    {
      id: `veh-demo-2-${uid.slice(0, 6)}`,
      ownerId: uid,
      plateNumber: 'D 9104 SPB',
      brandModel: 'Toyota HiAce Commuter Box',
      year: 2024,
      vehicleType: 'Box Pendingin',
      sppgUnit: 'SPPG Kec. Coblong',
      picName: 'Hendra Wijaya',
      picPhone: '0813-2219-4402',
      loanDate: isoOffset(-120),
      status: 'Aktif',
      odometer: 28900,
      taxAnnualDue: isoOffset(18), // Mendatang 18 hari lagi
      tax5YearDue: isoOffset(740),
      kirRequired: true,
      kirDue: isoOffset(11), // Segera 11 hari lagi
      notes: 'Dilengkapi box pendingin bahan pangan segar.',
    },
    {
      id: `veh-demo-3-${uid.slice(0, 6)}`,
      ownerId: uid,
      plateNumber: 'D 8731 SPC',
      brandModel: 'Suzuki Carry Pick Up FD',
      year: 2022,
      vehicleType: 'Pick Up',
      sppgUnit: 'SPPG Kec. Cicendo',
      picName: 'Rudi Hartono',
      picPhone: '0852-9011-7833',
      loanDate: isoOffset(-240),
      status: 'Perawatan',
      odometer: 61200,
      taxAnnualDue: isoOffset(84),
      tax5YearDue: isoOffset(26), // Mendatang 26 hari lagi
      kirRequired: true,
      kirDue: isoOffset(65),
      notes: 'Digunakan untuk angkut logistik bahan kering dari gudang pusat.',
    },
    {
      id: `veh-demo-4-${uid.slice(0, 6)}`,
      ownerId: uid,
      plateNumber: 'D 1625 SPA',
      brandModel: 'Mitsubishi L300 Box',
      year: 2024,
      vehicleType: 'Truk Box',
      sppgUnit: 'SPPG Kec. Antapani',
      picName: 'Agus Pratama',
      picPhone: '0817-5540-9910',
      loanDate: isoOffset(-95),
      status: 'Aktif',
      odometer: 19450,
      taxAnnualDue: isoOffset(165),
      tax5YearDue: isoOffset(920),
      kirRequired: true,
      kirDue: isoOffset(118),
      notes: 'Kondisi prima, rutin distribusi 6 hari per minggu.',
    },
  ];

  const batch1 = writeBatch(db);
  for (const v of vehicles) {
    batch1.set(doc(db, 'vehicles', v.id), {
      ...v,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vehicles');
  }

  // Batch 2: 4 Expenses + 2 Maintenance/KIR + sentinel mark on users/{uid}
  const expenses = [
    {
      id: `exp-demo-1-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[0].id,
      plateNumber: vehicles[0].plateNumber,
      sppgUnit: vehicles[0].sppgUnit,
      date: todayIso,
      monthKey: nowMonth,
      category: 'BBM',
      amount: 350000,
      odometer: 42350,
      vendor: 'SPBU Pertamina Pasteur',
      receiptNo: 'STR-2026-0412',
      description: 'Pengisian Pertalite penuh untuk distribusi rute pagi.',
    },
    {
      id: `exp-demo-2-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[1].id,
      plateNumber: vehicles[1].plateNumber,
      sppgUnit: vehicles[1].sppgUnit,
      date: dMinus2,
      monthKey: nowMonth,
      category: 'BBM',
      amount: 480000,
      odometer: 28900,
      vendor: 'SPBU Pertamina Dago',
      receiptNo: 'STR-2026-0408',
      description: 'Solar Dexlite untuk pengiriman bahan dingin.',
    },
    {
      id: `exp-demo-3-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[2].id,
      plateNumber: vehicles[2].plateNumber,
      sppgUnit: vehicles[2].sppgUnit,
      date: dMinus5,
      monthKey: nowMonth,
      category: 'Servis & Perbaikan',
      amount: 1250000,
      odometer: 61200,
      vendor: 'Bengkel Resmi Suzuki Soekarno-Hatta',
      receiptNo: 'INV-SZK-9921',
      description: 'Ganti oli mesin, filter oli, dan kampas rem depan.',
    },
    {
      id: `exp-demo-4-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[3].id,
      plateNumber: vehicles[3].plateNumber,
      sppgUnit: vehicles[3].sppgUnit,
      date: dMinus7,
      monthKey: nowMonth,
      category: 'Tol & Parkir',
      amount: 185000,
      odometer: 19450,
      vendor: 'Top Up E-Toll Mandiri',
      receiptNo: 'ET-88210',
      description: 'Saldo operasional tol distribusi mingguan Antapani.',
    },
  ];

  const maintenanceRecords = [
    {
      id: `mnt-demo-1-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[2].id,
      plateNumber: vehicles[2].plateNumber,
      sppgUnit: vehicles[2].sppgUnit,
      recordType: 'Servis Berkala',
      date: dMinus5,
      odometer: 61200,
      workshopOrAgency: 'Bengkel Resmi Suzuki Soekarno-Hatta',
      resultStatus: 'Selesai',
      nextDueDate: isoOffset(90),
      nextDueOdometer: 66200,
      cost: 1250000,
      notes: 'Servis rutin 60.000 km: oli mesin, filter udara, dan setel rem.',
    },
    {
      id: `mnt-demo-2-${uid.slice(0, 6)}`,
      ownerId: uid,
      vehicleId: vehicles[3].id,
      plateNumber: vehicles[3].plateNumber,
      sppgUnit: vehicles[3].sppgUnit,
      recordType: 'Uji KIR',
      date: isoOffset(-62),
      odometer: 17800,
      workshopOrAgency: 'UPT Pengujian Kendaraan Bermotor Dishub',
      resultStatus: 'Lulus',
      nextDueDate: isoOffset(118),
      nextDueOdometer: 0,
      cost: 175000,
      notes: 'Seluruh komponen pengereman, lampu, dan emisi lolos uji.',
    },
  ];

  const batch2 = writeBatch(db);
  for (const e of expenses) {
    batch2.set(doc(db, 'expenses', e.id), {
      ...e,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const m of maintenanceRecords) {
    batch2.set(doc(db, 'maintenance', m.id), {
      ...m,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const userRef = doc(db, 'users', uid);
  let userExists = false;
  try {
    const snap = await getDoc(userRef);
    userExists = snap.exists();
  } catch {
    userExists = false;
  }

  if (userExists) {
    batch2.update(userRef, {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch2.set(
      userRef,
      {
        ownerId: uid,
        displayName: (displayName || 'Pengelola Armada').slice(0, 100),
        demoSeeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
  }

  try {
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'expenses/maintenance');
  }
}
