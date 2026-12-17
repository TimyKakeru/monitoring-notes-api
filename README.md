# Monitoring Simple Notes API (Prometheus + Grafana)

Proyek ini merupakan implementasi sistem pemantauan (*monitoring*) sederhana menggunakan **Prometheus** dan **Grafana** yang dijalankan bersama aplikasi **Simple Notes API** (Node.js + Express) melalui **Docker Compose**.

## Cakupan Tugas

| Aspek | Keterangan |
| --- | --- |
| **Topik** | Monitoring: Prometheus + Grafana |
| **Cakupan Materi** | Metrics, health, scrape target, dashboard |
| **Demo Wajib** | Prometheus mengambil metrik aplikasi/container dan dashboard Grafana tampil |
| **Output Repository** | `prometheus.yml`, `dashboard.json`, `compose.yaml` (beserta kode aplikasi di `app/`) |

## Arsitektur & Alur Kerja

Sistem terdiri dari tiga layanan utama yang berjalan di dalam satu jaringan Docker:

1. **`notes-api` (port `4000`)** — Aplikasi REST API sederhana berbasis Node.js & Express yang mengekspos metrik performa di `/metrics` menggunakan `prom-client` serta status kesehatan di `/health`.
2. **`prometheus` (port `9090`)** — Menarik (*scrape*) data metrik dari `notes-api` dan dirinya sendiri setiap `5 detik`, lalu menyimpannya di *time-series database* (TSDB).
3. **`grafana` (port `3000`)** — Terhubung ke Prometheus sebagai *data source* untuk memvisualisasikan metrik dalam bentuk panel dan grafik interaktif secara *real-time*.

## Struktur Repository

```text
monitoring-notes-api/
├── app/
│   ├── Dockerfile        # Image Docker untuk Notes API (node:20-alpine)
│   ├── package.json      # Dependensi express dan prom-client
│   └── server.js         # Kode utama API, simulasi endpoint, /health, dan /metrics
├── compose.yaml          # Orkestrasi layanan notes-api, prometheus, dan grafana
├── prometheus.yml        # Konfigurasi interval scrape dan daftar target Prometheus
├── dashboard.json        # Template dashboard Grafana siap impor
└── README.md             # Dokumentasi proyek
```

## Prasyarat

- **Docker Desktop** (sudah termasuk Docker Engine dan Docker Compose)
- **Git**
- **Browser** (Chrome, Edge, atau Firefox)
- **curl** / Postman / Thunder Client (opsional, untuk mengirim trafik simulasi)

## Cara Menjalankan

1. Clone repository lalu masuk ke folder proyek:

   ```bash
   git clone <url-repository-kamu>
   cd monitoring-notes-api
   ```

2. Build dan jalankan seluruh container di latar belakang:

   ```bash
   docker compose up -d --build
   ```

3. Pastikan ketiga layanan berstatus `Up (healthy)`:

   ```bash
   docker compose ps
   ```

## Layanan & Endpoint

| Layanan / Endpoint | URL | Keterangan |
| --- | --- | --- |
| **Simple Notes API** | `http://localhost:4000/` | Informasi layanan dan daftar endpoint |
| **GET / POST Notes** | `http://localhost:4000/notes` | Membaca atau menambah catatan sementara di memori |
| **Simulasi Lambat** | `http://localhost:4000/slow` | Respons dengan jeda buatan `300 ms` |
| **Simulasi Error** | `http://localhost:4000/error` | Mengembalikan status HTTP `500` |
| **Health Check** | `http://localhost:4000/health` | Status `"ok"` dan `uptime_seconds` untuk pengecekan Docker |
| **Metrics Mentah** | `http://localhost:4000/metrics` | Data metrik format Prometheus (`process_*`, `nodejs_*`, dan custom) |
| **Prometheus UI** | `http://localhost:9090/targets` | Memantau status scrape target (`UP`/`DOWN`) |
| **Grafana UI** | `http://localhost:3000` | Login default: `admin` / `admin` |

> **Catatan:** Middleware pencatat metrik sengaja mengecualikan `/health` dan `/metrics` agar aktivitas pengecekan otomatis dari Docker maupun Prometheus tidak ikut menambah angka trafik aplikasi.

### Metrik Custom di `server.js`

- `http_requests_total` (*Counter*) — menghitung total HTTP request dengan label `method`, `route`, dan `status_code`.
- `http_request_duration_seconds` (*Histogram*) — mencatat distribusi durasi pemrosesan request dalam detik.
- Metrik bawaan Node.js dari `collectDefaultMetrics` — termasuk CPU, memori RSS, ukuran Heap, dan *event loop lag*.

## Menghubungkan Prometheus & Import Dashboard Grafana

1. Buka `http://localhost:3000` dan login dengan username `admin` dan password `admin`.
2. Masuk ke **Connections → Data sources → Add data source → Prometheus**.
3. Isi kolom **Prometheus server URL** dengan:

   ```text
   http://prometheus:9090
   ```

   *(Gunakan nama service `prometheus`, bukan `localhost`, karena Grafana berjalan di dalam container terpisah.)*

4. Klik **Save & test** hingga muncul notifikasi berhasil.
5. Buka **Dashboards → New → Import**, lalu unggah file `dashboard.json`.
6. Pada dropdown **DS_PROMETHEUS**, pilih data source Prometheus yang baru dibuat, lalu klik **Import**.

### Daftar Panel pada Dashboard (`Simple Notes API Monitoring`)

- **Status Target (UP/DOWN)** — memantau konektivitas job `prometheus` dan `notes-api`.
- **Total Request** — akumulasi seluruh HTTP request yang masuk.
- **Total Error (5xx)** — jumlah error server (otomatis berubah merah saat error ≥ 1).
- **Memori API (RSS)** — penggunaan memori fisik proses Node.js.
- **Request per Detik (RPS)** — trafik per *route* dan kode status HTTP.
- **Rata-rata Latensi per Route** — durasi respons rata-rata setiap endpoint.
- **CPU Proses API (%)** — persentase pemakaian CPU proses aplikasi.
- **Memori Heap Node.js** — perbandingan heap terpakai (*used*) dan total heap.

## Skenario Demo & Uji Beban

1. **Verifikasi endpoint & target**
   - Buka `http://localhost:4000/health` untuk menampilkan status sehat aplikasi.
   - Buka `http://localhost:4000/metrics` untuk menampilkan metrik mentah.
   - Buka `http://localhost:9090/targets` untuk memastikan `notes-api` dan `prometheus` berstatus **UP**.

2. **Simulasi trafik / uji beban ringan**

   Di Command Prompt (`cmd` Windows):

   ```cmd
   for /L %i in (1,1,20) do curl.exe -s http://localhost:4000/notes >nul
   for /L %i in (1,1,5) do curl.exe -s http://localhost:4000/slow >nul
   for /L %i in (1,1,5) do curl.exe -s http://localhost:4000/error >nul
   ```

   Di Bash (Linux / macOS / Git Bash):

   ```bash
   for i in {1..20}; do curl -s http://localhost:4000/notes > /dev/null; done
   for i in {1..5}; do curl -s http://localhost:4000/slow > /dev/null; done
   for i in {1..5}; do curl -s http://localhost:4000/error > /dev/null; done
   ```

   Tunggu `5–10 detik` agar panel di Grafana ikut