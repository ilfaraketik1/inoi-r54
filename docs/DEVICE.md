# Perangkat Target & Payload — INOI A75 Elegance (r54p1)

Dokumen ini merangkum spesifikasi target, struktur paket payload `r54p1`, perbandingan terhadap baseline stok `r32p1-01eac0` milik **INOI A75 Elegance**, serta aturan label SELinux yang terverifikasi dari repositori ini.

> **Catatan nama arsip**: File `advan-x1-audit-3.txt` dan `advan-x1-selinux.zip` di root repositori merupakan hasil audit dan dump `/vendor/etc/selinux` milik **INOI A75 Elegance**. Awalan nama file `advan-x1-` dibiarkan apa adanya agar tetap kompatibel dengan verifikasi checksum SHA-256.

## Identitas Hardware & Firmware

| Properti | Nilai terverifikasi (`advan-x1-audit-3.txt`) |
| --- | --- |
| Perangkat | INOI A75 Elegance |
| Fingerprint | `INOI/INOI_A75_Elegance/INOI_A75_Elegance:14/UP1A.231005.007/50826:user/release-keys` |
| Platform / SoC | MediaTek `mt6789` |
| GPU | Mali-G57 2 cores `r0p1` `0x9093` (`mali_kbase_mt6789`) |
| Kernel | `5.10.269-Aetherium4.5` |
| Userspace stok saat ini | `1.4 Valhall-"r32p1-01eac0"` |
| Target userspace | `r54p1` |
| ABI payload | `arm64-v8a` (`vendor/lib64/`) |
| Jumlah library manifest | 71 file penuh (`inoi-a75-manifest-r54p1.txt`) / 6 file delta `r38p1→r54p1` (`inoi-a75-manifest-r54p1-delta.txt`) |
| `ro.hardware.egl` / `vulkan` | `meow` / `mali` (`vulkan_renderengine: false`) |
| `ro.opengles.version` | `196610` (OpenGL ES 3.2) |
| Mount `/vendor` | `/dev/block/dm-3` `ext4 ro,seclabel,relatime` (86% terpakai, ~100 MB tersisa) |
| Root manager | KernelSU (`ksud 3.4.2-412-g637c18ba`, `uapi: 7`) + `mountify` |
| Slot / Bootloader | `_a` / verified boot `green` / `locked` |
| SELinux mode & versi policy | `Enforcing` · `plat_sepolicy_vers: 202504` · `genfs_labels_version: 202504` |
| Konteks SELinux HAL | `u:object_r:same_process_hal_file:s0` |

## Perbandingan Hash Stok INOI (`r32p1-01eac0`) vs Target `r54p1`

| Library (`/vendor/lib64/...`) | SHA-256 Stok INOI (`r32p1-01eac0`) | SHA-256 Target (`r54p1`) |
| --- | --- | --- |
| `egl/libGLES_meow.so` | `8dbab5aac788…dd48ac9e` | `c059e64925d8…72828dff` |
| `egl/mt6789/libGLES_mali.so` | `5e6b1d18a590…e4ef9cf2` | `83697701ce0c…2177dac` |
| `hw/mt6789/vulkan.mali.so` | `2ae46e5c85ff…6050c5b0` | `cef5a1ca86ad…6f1f28e5` |

Karena ketiga biner inti tersebut (serta library pendamping) berbeda dari baseline `r38p1`, **mode default untuk INOI A75 Elegance adalah `DELTA_ONLY=false` (penuh 71 library `r54p1`)**. Mode `DELTA_ONLY=true` (6 file) hanya cocok bila perangkat sudah berada di baseline `r38p1`.

## VINTF Graphics HALs

- `android.hardware.graphics.allocator@4.0::IAllocator/default` (`hwbinder`)
- `android.hardware.graphics.composer@2.3::IComposer/default` (`hwbinder`)
- `android.hardware.graphics.mapper@4.0::IMapper/default` (`passthrough` `32+64`)

## Audit & Perubahan SELinux (`advan-x1-selinux.zip`)

Seluruh **18 file** di dalam `advan-x1-selinux.zip` terverifikasi **18/18 cocok SHA-256** dengan daftar pada Bagian 5 `advan-x1-audit-3.txt`.

Hasil pemeriksaan aturan `vendor_file_contexts` milik INOI:
- **Sudah tersedia**: `android.hardware.graphics.common-V[0-9]+-ndk.so`, `/vendor/lib(64)?/libGLES_mali.so`, `libgpud.so`, `libladder.so`, `libged.so`, `libgpu_aux.so`, `libgralloc_extra.so`, `libgralloc_metadata.so`, `vulkan.mali.so`, serta `ro.vendor.arm.` pada `vendor_property_contexts`.
- **Ditambahkan lewat `payload/file_contexts.add`**:

```text
/(vendor|system/vendor)/lib(64)?/egl(/mt[0-9]+[a-z]*)?/libGLES_mali\.so               u:object_r:same_process_hal_file:s0
/(vendor|system/vendor)/lib(64)?/libmtk_mali_user\.so                                 u:object_r:same_process_hal_file:s0
/(vendor|system/vendor)/lib(64)?/libr54shim\.so                                       u:object_r:same_process_hal_file:s0
/(vendor|system/vendor)/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so      u:object_r:same_process_hal_file:s0
```

## Properti EGL YUV (`payload/egl-yuv-buckets.prop`)

Berisi 12 YUV bucket (24 properti `ro.vendor.arm.egl.configs.*`: `nv12`, `nv21`, `nv16`, `yuyv`, `y0l2`, `p010`, `p210`, `y210`, `y410`, `q410`, `yuv420`, `yvu420` `hal_format` & `recordable=true`). `vendor_property_contexts` INOI sudah memetakan `ro.vendor.arm.` ke `u:object_r:vendor_mtk_gpu_prop:s0`, sehingga file ini otomatis dikemas sebagai `system.prop` di dalam modul KernelSU/Magisk.

## Catatan Deployment

- Gunakan mode `magisk` (overlay systemless KernelSU + `mountify`) alih-alih memodifikasi `/vendor` secara langsung, karena partisi `/vendor` di-mount `ro` dan sudah terpakai 86%.
- Skrip `scripts/package-payload.sh` menyertakan `customize.sh` dan `post-fs-data.sh` untuk menerapkan `chcon u:object_r:same_process_hal_file:s0` pada seluruh `.so` serta `u:object_r:file_contexts_file:s0` pada `vendor_file_contexts` sebelum `surfaceflinger` dan `gralloc` berjalan.
- Nonaktifkan modul GPU lain yang bentrok (misalnya `mali_panfrost_vk13`) sebelum boot ulang.
- Selalu verifikasi `sha256sum -c inoi-a75-payload-r54p1.zip.sha256` dan manifest library sebelum pemasangan.
