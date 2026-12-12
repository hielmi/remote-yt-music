# Remote YT Music — LAN Party Queue

Aplikasi web **remote control & antrean musik YouTube Music berbasis jaringan lokal (LAN / Wi-Fi)**. Teman-teman di jaringan Wi-Fi yang sama bisa membuka halaman tamu lewat HP/laptop (cukup scan QR Code), mencari lagu/lirik/playlist, dan menambahkannya ke antrean untuk diputar langsung di speaker **PC Host** — lengkap dengan **Auto-Radio YouTube Music**, **Lirik Sing-Along**, **Vote Skip**, dan **Recap Sesi**.

---

## Fitur Utama

### Halaman Tamu (`index.php`)
- **Pencarian Lengkap**: Cari berdasarkan judul lagu, artis, video, playlist, **lirik lagu** (LRCLIB + YouTube Music), atau tempel langsung URL YouTube / YouTube Music / Playlist.
- **Explore YouTube Music**: Jelajahi rekomendasi, charts, dan mood langsung dari YouTube Music.
- **Antrean Prioritas & Drag-and-Drop**: Request teman selalu diprioritaskan di atas antrean Auto-Radio, serta mendukung pengaturan urutan antrean.
- **Lirik Sing-Along**: Tampilan lirik tersinkronisasi (synced lyrics) maupun lirik statis, dengan opsi pencarian/pemilihan lirik alternatif.
- **Vote Skip**: Tamu dapat melakukan voting untuk melewati lagu yang sedang diputar (ambang batas dapat diatur oleh Host).
- **Aktivitas & Recap**: Lihat riwayat aktivitas antrean serta **Recap** statistik pemutaran yang bisa diekspor ke format Story.
- **Anti-Spam & Cooldown**: Mendukung pembatasan cooldown (per IP atau global) serta batas maksimal antrean pending per IP.

### Panel & Speaker Host (`host.php`)
- **Host Speaker Player**: Pemutar YouTube IFrame utama dengan kontrol Play/Pause, Prev/Next, Seek, Shuffle, Repeat, Volume Master, dan Panic Bar (`ESC` untuk mute cepat).
- **Auto-Radio YouTube Music**: Saat antrean request habis, sistem otomatis mengisi dan memutar lagu-lagu terkait (*Same Vibe* / *Artist Radio* / *Last Request*) dengan deduplikasi riwayat agar tidak memutar lagu yang sama berulang-ulang.
- **QR Code LAN Otomatis**: Mendeteksi alamat IP LAN/Wi-Fi pada PC Host dan membuat QR Code agar tamu langsung terhubung.
- **Moderasi & Ban Lagu**: Host dapat memblokir (*ban*) lagu tertentu agar tidak bisa di-request atau diputar lagi oleh Auto-Radio.
- **Pengaturan Fleksibel & Host PIN**: Akses otomatis dari `localhost`, dan dilindungi **Host PIN** (di-hash dengan `password_hash`) jika dibuka dari perangkat lain di LAN.
- **Integrasi Opsional Pear Desktop**: Mendukung penerusan antrean ke API lokal Pear Desktop (`http://127.0.0.1:26538`) jika diaktifkan.

---

## Arsitektur Singkat

```text
remote-yt-music/
├── index.php                # Halaman Tamu (Guest UI)
├── host.php                 # Halaman Pemutar & Panel Kontrol Host
├── api.php                  # REST API backend (PHP)
├── start-service.bat        # Launcher manual untuk Node.js InnerTube service (Windows)
├── app/
│   ├── Bootstrap.php        # Helper request, validasi, dan autentikasi Host PIN
│   ├── Database.php         # SQLite (WAL mode), migrasi otomatis, cache & settings
│   ├── NetworkHelper.php    # Deteksi IP LAN/Wi-Fi untuk QR Code
│   ├── QueueEngine.php      # Logika antrean, prioritas, Auto-Radio, ban & history
│   └── YtmBridge.php        # Jembatan PHP <-> Node.js service (auto-start)
├── assets/
│   ├── css/app.css          # Styling UI
│   ├── js/                  # Script Guest, Host, Lyrics, QR, Drag-and-Drop, Recap
│   └── audio/               # Efek suara notifikasi antrean
├── service/
│   ├── package.json         # Dependensi Node.js (youtubei.js)
│   └── server.mjs           # Local HTTP service InnerTube YT Music (port 47831)
└── storage/
    └── .htaccess            # Melindungi folder storage dari akses HTTP langsung
```

> **Catatan:** Database `storage/ytmusic.sqlite`, file log, dan `service/node_modules/` sengaja diabaikan di `.gitignore` dan akan dibuat otomatis saat aplikasi dijalankan.

---

## Prasyarat

- **PHP 8.1+** dengan ekstensi `pdo_sqlite`, `curl`, dan `mbstring` (misalnya melalui **Laragon**, XAMPP, atau web server Apache/Nginx)
- **Node.js 20+** dan **npm** (untuk menjalankan helper service `youtubei.js`)
- Koneksi internet pada PC Host (untuk memuat YouTube IFrame Player, metadata YouTube Music, dan lirik)
- Jaringan Wi-Fi / LAN yang sama antara PC Host dan perangkat tamu

---

## Instalasi & Menjalankan

1. **Clone repository** ke document root web server kamu (contoh untuk Laragon):
   ```bash
   git clone https://github.com/ikhlasrama16/remote-yt-music.git
   cd remote-yt-music
   ```

2. **Install dependensi Node.js** di folder `service/`:
   ```bash
   cd service
   npm install
   cd ..
   ```

3. **Jalankan Web Server** (Apache/Nginx melalui Laragon atau PHP built-in server).
   - Pastikan firewall Windows mengizinkan akses port web server (biasanya port `80`) pada jaringan Private/LAN agar perangkat tamu bisa mengaksesnya.

4. **Buka Panel Host di PC Host**:
   ```text
   http://localhost/remote-yt-music/host.php
   ```
   - Klik banner **Aktifkan Suara Speaker PC** pada tab Host agar browser mengizinkan autoplay audio.
   - Node.js InnerTube service (`127.0.0.1:47831`) akan dinyalakan otomatis oleh PHP saat dibutuhkan. Kamu juga bisa menyalakannya secara manual lewat `start-service.bat` atau `npm start` di folder `service/`.

5. **Undang Teman di LAN**:
   - Scan **QR Code** yang tampil di `host.php` dari HP/laptop teman, atau buka URL IP LAN yang ditampilkan (misalnya `http://192.168.x.x/remote-yt-music/`).

---

## Keamanan & Privasi

- **Tidak memerlukan API Key YouTube**: Pencarian dan rekomendasi berjalan secara lokal melalui `youtubei.js` (InnerTube) pada `127.0.0.1:47831` sehingga tidak mengekspos service Node.js ke jaringan luar.
- **Proteksi Direktori**: Folder `app/`, `service/`, dan `storage/` dilindungi `.htaccess` (`Require all denied`) untuk mencegah akses langsung ke file internal dan database SQLite saat dijalankan di Apache.
- **Autentikasi Host**: Panel Host otomatis terbuka hanya untuk `127.0.0.1` / `::1`. Akses dari IP LAN lain memerlukan **Host PIN** yang disimpan dalam bentuk hash (`password_hash`).
- **Direkomendasikan untuk LAN tepercaya**: Aplikasi ini dirancang untuk penggunaan jaringan lokal (Wi-Fi rumah/kantor/acara), bukan untuk diekspos langsung ke internet publik.

---

## Troubleshooting

- **Suara tidak keluar di PC Host**: Pastikan tab `host.php` terbuka di PC Host dan klik banner aktivasi suara (kebijakan autoplay browser).
- **YouTube Player API gagal dimuat (Brave / AdBlocker)**: Matikan *Brave Shields* atau ekstensi pemblokir skrip untuk `localhost`.
- **Node service tidak menyala otomatis**: Jalankan `start-service.bat` (Windows) atau `cd service && node server.mjs --port=47831` untuk melihat pesan error secara langsung, lalu pastikan versi Node.js adalah `v20+`.
- **HP teman tidak bisa membuka URL LAN**: Pastikan PC Host dan HP berada di jaringan Wi-Fi/LAN yang sama, pilih adapter IP yang sesuai di dropdown `host.php` (hindari adapter virtual seperti WSL/VMware/VirtualBox), dan izinkan port HTTP di Windows Firewall.
