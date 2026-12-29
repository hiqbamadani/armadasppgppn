# Security Specification — Armada SPPG

## 1. Data Invariants
1. Setiap dokumen `vehicles`, `expenses`, `maintenance`, dan `users` wajib memiliki `ownerId` yang sama dengan `request.auth.uid`.
2. Pengguna hanya dapat membaca (`get`/`list`), membuat (`create`), mengubah (`update`), atau menghapus (`delete`) dokumen miliknya sendiri (atau admin terverifikasi).
3. Dokumen `expenses` dan `maintenance` wajib merujuk ke `vehicleId` yang benar-benar ada di `/vehicles/{vehicleId}` dan dimiliki oleh pengguna yang sama (`ownerId == request.auth.uid`).
4. Seluruh timestamp (`createdAt`, `updatedAt`) wajib menggunakan server timestamp (`request.time`) dan `createdAt`/`ownerId` bersifat immutable setelah dibuat.
5. Seluruh dokumen ID wajib lolos `isValidId()` (`^[a-zA-Z0-9_\-]+$`, maksimal 128 karakter).
6. Semua field string wajib dibatasi `.size()` dan semua nominal angka dibatasi rentang wajar.
7. Tidak ada shadow fields: `keys().hasAll(...)` dan `keys().hasOnly(...)` pada create, `affectedKeys().hasOnly(...)` pada update.
8. Admin check (`hiqbamadani@gmail.com`) wajib memeriksa `request.auth.token.email_verified == true`.

## 2. Dirty Dozen Payloads (Wajib PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /vehicles` tanpa token auth.
2. **Cross-tenant read**: User B mencoba `GET /vehicles/{vehicleMilikUserA}`.
3. **Blanket list scraping**: User B menjalankan `LIST /expenses` tanpa filter `where('ownerId', '==', uidB)`.
4. **Owner spoofing create**: User A membuat `/vehicles/v1` dengan `ownerId: "uid-lain"`.
5. **Shadow field injection**: User A membuat `/vehicles/v1` dengan field tambahan `isApproved: true`.
6. **Unverified email admin spoof**: Token dengan `email: "hiqbamadani@gmail.com"` tetapi `email_verified: false`.
7. **Orphan expense**: User A membuat `/expenses/e1` dengan `vehicleId: "tidak-ada"`.
8. **Cross-tenant expense link**: User B membuat `/expenses/e2` merujuk `vehicleId` milik User A.
9. **Client timestamp forgery**: Create `/vehicles/v1` dengan `createdAt` manual (bukan `request.time`).
10. **Immutable field mutation**: Update `/vehicles/v1` mengubah `ownerId` atau `createdAt`.
11. **Value poisoning**: Update `/expenses/e1` dengan `amount: -500000` atau `description` sepanjang 2000 karakter.
12. **ID poisoning**: Create `/vehicles/` dengan ID berisi karakter ilegal atau panjang > 128 karakter.
