import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ComplianceAlert,
  Expense,
  ExpenseCategory,
  MaintenanceRecord,
  UserWorkspace,
  Vehicle,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateDocId } from './utils';
import type {
  ExpenseFormData,
  MaintenanceFormData,
  VehicleFormData,
} from '../components/Modals';

const QUERY_LIMIT = 200;

export async function ensureUserWorkspace(
  uid: string,
  displayName: string
): Promise<UserWorkspace> {
  const ref = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserWorkspace, 'id'>) };
    }
    const cleanName = (displayName || 'Pengelola Armada').trim().slice(0, 100) || 'Pengelola Armada';
    const payload = {
      ownerId: uid,
      displayName: cleanName,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: uid,
      ownerId: uid,
      displayName: cleanName,
      demoSeeded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeFleetData(
  uid: string,
  callbacks: {
    onWorkspace: (ws: UserWorkspace | null) => void;
    onVehicles: (vehicles: Vehicle[]) => void;
    onExpenses: (expenses: Expense[]) => void;
    onMaintenance: (records: MaintenanceRecord[]) => void;
    onError: (err: unknown) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          callbacks.onWorkspace({ id: snap.id, ...(snap.data() as Omit<UserWorkspace, 'id'>) });
        } else {
          callbacks.onWorkspace(null);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (err) {
          callbacks.onError(err);
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'vehicles'), where('ownerId', '==', uid), limit(QUERY_LIMIT)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
          .sort((a, b) => a.plateNumber.localeCompare(b.plateNumber));
        callbacks.onVehicles(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'vehicles');
        } catch (err) {
          callbacks.onError(err);
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'expenses'), where('ownerId', '==', uid), limit(QUERY_LIMIT)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }));
        callbacks.onExpenses(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'expenses');
        } catch (err) {
          callbacks.onError(err);
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'maintenance'), where('ownerId', '==', uid), limit(QUERY_LIMIT)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MaintenanceRecord, 'id'>),
        }));
        callbacks.onMaintenance(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'maintenance');
        } catch (err) {
          callbacks.onError(err);
        }
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

// --- Vehicles ---
export async function createVehicle(uid: string, data: VehicleFormData): Promise<void> {
  const id = generateDocId('veh');
  const path = `vehicles/${id}`;
  try {
    await setDoc(doc(db, 'vehicles', id), {
      ownerId: uid,
      plateNumber: data.plateNumber,
      brandModel: data.brandModel,
      year: Math.round(data.year),
      vehicleType: data.vehicleType,
      sppgUnit: data.sppgUnit,
      picName: data.picName,
      picPhone: data.picPhone,
      loanDate: data.loanDate,
      status: data.status,
      odometer: Math.round(data.odometer),
      taxAnnualDue: data.taxAnnualDue,
      tax5YearDue: data.tax5YearDue,
      kirRequired: Boolean(data.kirRequired),
      kirDue: data.kirRequired ? data.kirDue : '',
      notes: data.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVehicle(
  uid: string,
  existing: Vehicle,
  data: VehicleFormData
): Promise<void> {
  const path = `vehicles/${existing.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'vehicles', existing.id), {
      plateNumber: data.plateNumber,
      brandModel: data.brandModel,
      year: Math.round(data.year),
      vehicleType: data.vehicleType,
      sppgUnit: data.sppgUnit,
      picName: data.picName,
      picPhone: data.picPhone,
      loanDate: data.loanDate,
      status: data.status,
      odometer: Math.round(data.odometer),
      taxAnnualDue: data.taxAnnualDue,
      tax5YearDue: data.tax5YearDue,
      kirRequired: Boolean(data.kirRequired),
      kirDue: data.kirRequired ? data.kirDue : '',
      notes: data.notes,
      updatedAt: serverTimestamp(),
    });

    // Keep denormalized plateNumber & sppgUnit synced if changed
    if (existing.plateNumber !== data.plateNumber || existing.sppgUnit !== data.sppgUnit) {
      const [expSnap, mntSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'expenses'),
            where('ownerId', '==', uid),
            where('vehicleId', '==', existing.id),
            limit(QUERY_LIMIT)
          )
        ),
        getDocs(
          query(
            collection(db, 'maintenance'),
            where('ownerId', '==', uid),
            where('vehicleId', '==', existing.id),
            limit(QUERY_LIMIT)
          )
        ),
      ]);
      for (const d of expSnap.docs) {
        batch.update(d.ref, {
          plateNumber: data.plateNumber,
          sppgUnit: data.sppgUnit,
          updatedAt: serverTimestamp(),
        });
      }
      for (const d of mntSnap.docs) {
        batch.update(d.ref, {
          plateNumber: data.plateNumber,
          sppgUnit: data.sppgUnit,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVehicle(uid: string, vehicleId: string): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    const [expSnap, mntSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'expenses'),
          where('ownerId', '==', uid),
          where('vehicleId', '==', vehicleId),
          limit(QUERY_LIMIT)
        )
      ),
      getDocs(
        query(
          collection(db, 'maintenance'),
          where('ownerId', '==', uid),
          where('vehicleId', '==', vehicleId),
          limit(QUERY_LIMIT)
        )
      ),
    ]);

    const batch = writeBatch(db);
    for (const d of expSnap.docs) batch.delete(d.ref);
    for (const d of mntSnap.docs) batch.delete(d.ref);
    batch.delete(doc(db, 'vehicles', vehicleId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Expenses ---
export async function createExpense(
  uid: string,
  vehicle: Vehicle,
  data: ExpenseFormData
): Promise<void> {
  const id = generateDocId('exp');
  const path = `expenses/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'expenses', id), {
      ownerId: uid,
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      date: data.date,
      monthKey: data.date.slice(0, 7),
      category: data.category,
      amount: Math.round(data.amount),
      odometer: Math.round(data.odometer),
      vendor: data.vendor,
      receiptNo: data.receiptNo,
      description: data.description,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (data.odometer > vehicle.odometer) {
      batch.update(doc(db, 'vehicles', vehicle.id), {
        odometer: Math.round(data.odometer),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  expenseId: string,
  vehicle: Vehicle,
  data: ExpenseFormData
): Promise<void> {
  const path = `expenses/${expenseId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'expenses', expenseId), {
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      date: data.date,
      monthKey: data.date.slice(0, 7),
      category: data.category,
      amount: Math.round(data.amount),
      odometer: Math.round(data.odometer),
      vendor: data.vendor,
      receiptNo: data.receiptNo,
      description: data.description,
      updatedAt: serverTimestamp(),
    });
    if (data.odometer > vehicle.odometer) {
      batch.update(doc(db, 'vehicles', vehicle.id), {
        odometer: Math.round(data.odometer),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const path = `expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Maintenance & KIR ---
export async function createMaintenance(
  uid: string,
  vehicle: Vehicle,
  data: MaintenanceFormData
): Promise<void> {
  const id = generateDocId('mnt');
  const path = `maintenance/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'maintenance', id), {
      ownerId: uid,
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      recordType: data.recordType,
      date: data.date,
      odometer: Math.round(data.odometer),
      workshopOrAgency: data.workshopOrAgency,
      resultStatus: data.resultStatus,
      nextDueDate: data.nextDueDate || '',
      nextDueOdometer: Math.round(data.nextDueOdometer),
      cost: Math.round(data.cost),
      notes: data.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (data.logToExpense && data.cost > 0) {
      const catMap: Record<MaintenanceFormData['recordType'], ExpenseCategory> = {
        'Servis Berkala': 'Servis & Perbaikan',
        Perbaikan: 'Servis & Perbaikan',
        'Uji KIR': 'Uji KIR',
        'Perpanjangan Pajak': 'Pajak & STNK',
      };
      const expId = generateDocId('exp');
      batch.set(doc(db, 'expenses', expId), {
        ownerId: uid,
        vehicleId: vehicle.id,
        plateNumber: vehicle.plateNumber,
        sppgUnit: vehicle.sppgUnit,
        date: data.date,
        monthKey: data.date.slice(0, 7),
        category: catMap[data.recordType],
        amount: Math.round(data.cost),
        odometer: Math.round(data.odometer),
        vendor: data.workshopOrAgency,
        receiptNo: '',
        description: `${data.recordType}${data.notes ? ` — ${data.notes}` : ''}`.slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const vPatch: Record<string, unknown> = {};
    if (data.odometer > vehicle.odometer) {
      vPatch.odometer = Math.round(data.odometer);
    }
    if (data.syncVehicleKirDue && data.nextDueDate) {
      vPatch.kirRequired = true;
      vPatch.kirDue = data.nextDueDate;
    }
    if (Object.keys(vPatch).length > 0) {
      vPatch.updatedAt = serverTimestamp();
      batch.update(doc(db, 'vehicles', vehicle.id), vPatch);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMaintenance(
  recordId: string,
  vehicle: Vehicle,
  data: MaintenanceFormData
): Promise<void> {
  const path = `maintenance/${recordId}`;
  try {
    await updateDoc(doc(db, 'maintenance', recordId), {
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      recordType: data.recordType,
      date: data.date,
      odometer: Math.round(data.odometer),
      workshopOrAgency: data.workshopOrAgency,
      resultStatus: data.resultStatus,
      nextDueDate: data.nextDueDate || '',
      nextDueOdometer: Math.round(data.nextDueOdometer),
      cost: Math.round(data.cost),
      notes: data.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMaintenance(recordId: string): Promise<void> {
  const path = `maintenance/${recordId}`;
  try {
    await deleteDoc(doc(db, 'maintenance', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Quick Renewal ---
export async function saveComplianceRenewal(
  uid: string,
  vehicle: Vehicle,
  alert: ComplianceAlert,
  payload: {
    renewalDate: string;
    nextDueDate: string;
    cost: number;
    agency: string;
    notes: string;
    logToExpense: boolean;
  }
): Promise<void> {
  const path = `vehicles/${vehicle.id}`;
  try {
    const batch = writeBatch(db);
    const isKir = alert.kind === 'Uji KIR';
    const is5Yr = alert.kind === 'Pajak 5 Tahunan (STNK)';

    batch.update(doc(db, 'vehicles', vehicle.id), {
      ...(isKir
        ? { kirRequired: true, kirDue: payload.nextDueDate }
        : is5Yr
          ? { tax5YearDue: payload.nextDueDate }
          : { taxAnnualDue: payload.nextDueDate }),
      updatedAt: serverTimestamp(),
    });

    const mntId = generateDocId('mnt');
    batch.set(doc(db, 'maintenance', mntId), {
      ownerId: uid,
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      recordType: isKir ? 'Uji KIR' : 'Perpanjangan Pajak',
      date: payload.renewalDate,
      odometer: vehicle.odometer,
      workshopOrAgency: payload.agency,
      resultStatus: isKir ? 'Lulus' : 'Selesai',
      nextDueDate: payload.nextDueDate,
      nextDueOdometer: 0,
      cost: Math.round(payload.cost),
      notes: payload.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (payload.logToExpense && payload.cost > 0) {
      const expId = generateDocId('exp');
      batch.set(doc(db, 'expenses', expId), {
        ownerId: uid,
        vehicleId: vehicle.id,
        plateNumber: vehicle.plateNumber,
        sppgUnit: vehicle.sppgUnit,
        date: payload.renewalDate,
        monthKey: payload.renewalDate.slice(0, 7),
        category: isKir ? 'Uji KIR' : 'Pajak & STNK',
        amount: Math.round(payload.cost),
        odometer: vehicle.odometer,
        vendor: payload.agency,
        receiptNo: '',
        description: payload.notes.slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
