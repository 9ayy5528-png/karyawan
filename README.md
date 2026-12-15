# Database FB

Aplikasi pencatatan posting grup Facebook untuk karyawan, satu file
`index.html` dengan Firebase Authentication dan Realtime Database
project `fbkaryawan`.

- Karyawan daftar dan masuk memakai username + kata sandi, tanpa email.
- Tab: Home, Fanpage, Riwayat, List grup, Catatan.
- Tab Karyawan khusus akun `admin` untuk melihat progres semua karyawan.

## Hosting di GitHub Pages

Upload semua file di repository ini (semua di root, tanpa folder), lalu
**Settings > Pages > Deploy from a branch > main > / (root)**.

## Reset kata sandi karyawan (alat lokal admin)

`reset-kata-sandi.js` dijalankan admin di komputer sendiri, bukan di
GitHub Pages. Caranya:

1. Pasang Node.js LTS dari https://nodejs.org.
2. Di Firebase Console project `fbkaryawan`: ikon roda gigi
   **Project settings > Service accounts > Generate new private key**.
   Simpan file JSON-nya di folder yang sama dengan nama
   `serviceAccountKey.json`.
3. Sekali saja jalankan `npm install`.
4. Setiap reset jalankan `node reset-kata-sandi.js`, ketik username
   karyawan, konfirmasi, lalu isi kata sandi baru atau kosongkan untuk
   dibuatkan kata sandi sementara.

Data dan progres karyawan tidak berubah, sesi login lamanya dicabut.
Alat ini tidak bisa menampilkan kata sandi lama; Firebase hanya
menyimpan hash-nya.

> **PENTING:** `serviceAccountKey.json` adalah kunci penuh project
> Firebase. Jangan pernah di-commit ke GitHub atau dibagikan.
> `.gitignore` di repository ini sudah memblokirnya.
