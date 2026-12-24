# INOI A75 Elegance Payload — r54p1 (`inoi-r54`)

Otomasi pengemasan, audit checksum SHA-256, dan konteks SELinux untuk payload grafis/vendor **INOI A75 Elegance** (**MediaTek MT6789**, GPU **Mali-G57 2 cores `r0p1` `0x9093`**), mengacu pada pola `ilfaraketik1/advan-x1-payload-r54`.

> **Catatan file sumber**: Arsip `advan-x1-selinux.zip` dan log `advan-x1-audit-3.txt` yang diunggah ke repositori ini adalah **milik INOI A75 Elegance** (awalan nama `advan-x1-` dipertahankan apa adanya agar tetap sinkron dengan checksum audit).

## Ringkasan perangkat & sumber

- Perangkat: **INOI A75 Elegance** (`INOI/INOI_A75_Elegance/INOI_A75_Elegance:14/UP1A.231005.007/50826:user/release-keys`)
- Platform / GPU: MediaTek `mt6789`, **Mali-G57 2 cores `r0p1` `0x9093`** (`mali_kbase_mt6789`)
- Kernel: `5.10.269-Aetherium4.5`
- Userspace stok saat ini: **`r32p1-01eac0`** → target: **`r54p1`**
- ABI target: `arm64-v8a` (`vendor/lib64/`)
- Manifest SHA-256:
  - Penuh (**default untuk INOI dari `r32p1`**): **71** file (`inoi-a75-manifest-r54p1.txt`)
  - Delta (`r38p1 → r54p1` saja): **6** file (`inoi-a75-manifest-r54p1-delta.txt`)
- Properti EGL YUV: 12 bucket / 24 properti `ro.vendor.arm.egl.configs.*` (`payload/egl-yuv-buckets.prop`)
- SELinux policy version: `202504` (`genfs_labels_version: 202504`, `Enforcing`) — **18/18 file** di `advan-x1-selinux.zip` cocok SHA-256 dengan audit log
- Konteks SELinux HAL: `u:object_r:same_process_hal_file:s0`
- Root / Mount: KernelSU (`ksud 3.4.2-412-g637c18ba`) + `mountify`, `/vendor` `ext4 ro` (86% terpakai)

## Catatan penting baseline INOI (`r32p1` vs `r54p1`)

Berbeda dari baseline `r38p1` di repo Advan X1, stok INOI A75 Elegance masih berada di **`r32p1-01eac0`**:

| Library (`/vendor/lib64/...`) | Stok INOI (`r32p1-01eac0`) | Target (`r54p1`) |
| --- | --- | --- |
| `egl/libGLES_meow.so` | `8dbab5aac788…` | `c059e64925d8…` |
| `egl/mt6789/libGLES_mali.so` | `5e6b1d18a590…` | `83697701ce0c…` |
| `hw/mt6789/vulkan.mali.so` | `2ae46e5c85ff…` | `cef5a1ca86ad…` |

Karena itu `scripts/package-payload.sh` dan `.github/workflows/build.yml` menggunakan **`DELTA_ONLY=false` (penuh 71 library)** sebagai default. Opsi `DELTA_ONLY=true` (6 file delta) tetap tersedia bila perangkat sudah diperbarui ke `r38p1`.

## Perubahan SELinux (`vendor_file_contexts`)

Dari audit `vendor_file_contexts` milik INOI (`advan-x1-selinux.zip`), aturan `android.hardware.graphics.common-V[0-9]+-ndk.so`, `/vendor/lib(64)?/libGLES_mali.so`, `libgpud.so`, dan `ro.vendor.arm.` **sudah ada**. Empat aturan berikut masih belum ada dan ditambahkan lewat `payload/file_contexts.add`:

- `/(vendor|system/vendor)/lib(64)?/egl(/mt[0-9]+[a-z]*)?/libGLES_mali\.so`
- `/(vendor|system/vendor)/lib(64)?/libmtk_mali_user\.so`
- `/(vendor|system/vendor)/lib(64)?/libr54shim\.so`
- `/(vendor|system/vendor)/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so`

## Properti EGL YUV (`payload/egl-yuv-buckets.prop`)

Menambahkan 12 YUV bucket (`nv12`, `nv21`, `nv16`, `yuyv`, `y0l2`, `p010`, `p210`, `y210`, `y410`, `q410`, `yuv420`, `yvu420` `hal_format` & `recordable=true`) untuk pipeline kamera & recording pada `r54p1`. Properti ini otomatis dikemas sebagai `system.prop` di dalam modul KernelSU/Magisk.

## Workflow GitHub Actions

Alur kerja dibagi menjadi dua tahap:

1. **`.github/workflows/build.yml`** — *Android r54p1 library package (INOI A75 Elegance)*
   - Menggunakan `eglr54.tar.xz` lokal atau mengunduhnya dari `source_repo` (default: `ilfaraketik1/advan-x1-payload-r54`).
   - Memverifikasi checksum SHA-256 terhadap `inoi-a75-manifest-r54p1.txt` (71 file) atau `inoi-a75-manifest-r54p1-delta.txt` (6 file).
   - Memeriksa header ELF `arm64-v8a` serta daftar `DT_NEEDED`.
   - Mengemas payload menggunakan `scripts/package-payload.sh` (mode `magisk` overlay atau `vendor`) dengan SELinux INOI (`advan-x1-selinux.zip`) lalu mengunggah artifact `inoi-a75-payload-r54p1`.
2. **`.github/workflows/publish-payload.yml`** — *Publish INOI Payload Release*
   - Mengunduh artifact dari run sukses terbaru `build.yml` (atau `run_id` tertentu).
   - Memverifikasi `sha256sum -c inoi-a75-payload-r54p1-packaged.zip.sha256`.
   - Membuat atau memperbarui GitHub Release berisi paket zip, checksum, manifest penuh & delta, `payload-metadata.json`, `file_contexts.add`, dan `egl-yuv-buckets.prop`.

## Struktur repositori

- `advan-x1-audit-3.txt` — log audit perangkat INOI A75 Elegance (7 bagian: kernel/DDK, vendor `.so`, EGL/Vulkan, mount/modul, SELinux, `DT_NEEDED`, ringkasan salin)
- `advan-x1-selinux.zip` — arsip dump `/vendor/etc/selinux` milik INOI A75 Elegance (18 file, 18/18 SHA-256 terverifikasi)
- `inoi-a75-manifest-r54p1.txt` — manifest SHA-256 penuh `r54p1` (71 library `vendor/lib64/`)
- `inoi-a75-manifest-r54p1-delta.txt` — manifest SHA-256 delta `r38p1→r54p1` (6 library)
- `payload/egl-yuv-buckets.prop` — 12 YUV bucket (24 properti) tambahan untuk `r54p1`
- `payload/file_contexts.add` — 4 aturan SELinux `same_process_hal_file` tambahan khusus INOI
- `payload/payload-metadata.json` — metadata JSON perangkat, perbandingan hash, SELinux, dan konfigurasi payload
- `scripts/package-payload.sh` — skrip pengemas lokal (KernelSU/Magisk systemless overlay atau repack `/vendor`, merge `vendor_file_contexts` otomatis)
- `out/inoi-a75-payload-r54p1.zip` & `.sha256` — kerangka paket modul KernelSU/Magisk `r54p1` hasil `scripts/package-payload.sh` (siap diisi biner `eglr54.tar.xz` atau dibangun otomatis via GitHub Actions)
- `.github/workflows/build.yml` & `publish-payload.yml` — workflow verifikasi, pengemasan, & rilis GitHub
- `docs/DEVICE.md` — dokumentasi target perangkat & catatan deployment INOI A75 Elegance
- `src/` & `server.ts` — aplikasi web **inoi-r54 Audit & Payload Inspector**

## Penggunaan lokal

Menjalankan aplikasi web (port `3000`):

```bash
npm install
npm run dev
```

Mengemas payload secara lokal lewat skrip:

```bash
# Mode default: penuh 71 library (rekomendasi dari stok r32p1 INOI)
export TARGET_REV=r54p1
export DEPLOY_MODE=magisk
export DELTA_ONLY=false
export INCLUDE_SELINUX=true
export SELINUX_ZIP=./advan-x1-selinux.zip
./scripts/package-payload.sh
```

Jika sudah memiliki arsip `eglr54.tar.xz` di root repo (atau mengekstraknya ke `./vendor-src`), skrip otomatis memverifikasi SHA-256 setiap `.so` dan memasukkannya ke dalam paket zip akhir.

## Catatan deployment

- Karena `/vendor` di-mount read-only (`ext4 ro`, 86% terpakai), gunakan mode `magisk` (overlay systemless KernelSU + `mountify`), bukan menyalin langsung ke `/vendor`.
- Pastikan seluruh library GPU dan shim berlabel `u:object_r:same_process_hal_file:s0` (`post-fs-data.sh` sudah menjalankan `chcon` otomatis saat early boot).
- Disediakan apa adanya untuk pengembangan device/ROM tanpa jaminan tersurat maupun tersirat.