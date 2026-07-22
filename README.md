# Finora Frontend

Frontend React satu halaman untuk **Finance Tracker Backend Laravel**. Aplikasi ini tidak memiliki login, registrasi, atau database frontend. Seluruh data transaksi dibaca dan disimpan melalui backend Laravel berbasis file JSON.

## Fitur

- Ringkasan saldo, pendapatan, pengeluaran, dan surplus/defisit
- Grafik arus kas dan komposisi pengeluaran
- Tambah, edit, serta hapus transaksi melalui modal
- Pencarian dan filter jenis, kategori, serta rentang tanggal
- Ekspor laporan CSV sesuai filter aktif
- Status koneksi dan penanganan error backend
- Tampilan responsif untuk desktop, tablet, dan ponsel

## Persyaratan

- Node.js 22 atau lebih baru
- Backend Laravel berjalan di `http://127.0.0.1:8000`

## Menjalankan frontend

```bash
npm install
copy .env.example .env.local
npm run dev
```

Untuk macOS/Linux, gunakan `cp .env.example .env.local`.

Buka alamat yang ditampilkan terminal, umumnya `http://localhost:5173`.

## Menghubungkan backend

Alamat API dapat diubah melalui `.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

Setelah nilai diubah, jalankan ulang frontend. Backend harus mengizinkan origin frontend pada konfigurasi CORS.

## Menjalankan backend dan frontend

Terminal pertama, dari folder backend:

```bash
php artisan serve
```

Terminal kedua, dari folder frontend:

```bash
npm run dev
```

## Build produksi lokal

```bash
npm run build
npm run start
```
