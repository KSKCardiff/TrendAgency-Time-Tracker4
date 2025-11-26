# TrendAgency Daily Hours App (Weekly, day-by-day)

Bu versiyon zaman sayacı (start/stop) kullanmaz. Her ekip üyesi, **haftanın her günü**
(Pazartesi–Pazar) için her projede kaç **tam saat** çalıştığını girer.

- Saatler **tam sayı** ve **0 veya pozitif** olmalı.
- Bir kullanıcının bir gün içindeki **tüm projelerdeki toplam saati 24'ü geçemez**.
- Hafta, **Türkiye saatiyle Pazartesi 00:00 - Pazar 23:59** aralığıdır.
- Admin, bu haftanın özetini:
  - Gün gün, kullanıcı + proje bazında,
  - Her sütunun altında **toplam günlük saat**,
  - Her satırda **haftalık toplam**,
  - Ayrı bir tabloda her kullanıcı için **haftalık toplam saat**,
  görebilir ve hepsini **CSV (Excel)** olarak indirebilir.

## Hesaplar (seed)

- Admin: `can@trendagency.co.uk` / `passTAword123`
- Uzmanlar:
  - `metehan@trendagency.co.uk` / `password123`
  - `caner.kocabiyik@trendbasket.net` / `password123`
  - `burak.varal@trendbasket.net` / `password123`
  - `sena.demirci@trendbasket.net` / `password123`

Projeler (seed):

- EuroLeague Türkiye
- Mythos Cards
- EuroCup
- TrendBasket
- eFIBA
- PBM
- Diğer ajans işleri

Tüm kullanıcılar tüm projelere atanmıştır (UserProject).

## Özellikler

- Kullanıcı dashboard:
  - Haftanın günlerine göre tablo (satırlar: projeler).
  - Günlük toplam satırı (tüm projeler).
  - 24 saat sınırı (hem frontend hem backend).
- Admin panel:
  - Günlük özet tablo:
    - Her satır: kullanıcı + proje + 7 gün + **haftalık toplam**.
    - En altta: her güne ait **kolon toplamı**, ayrıca tüm haftanın global toplamı.
  - Haftalık kullanıcı toplamları:
    - Örn. Metehan 30 saat, Caner 40 saat, ...
    - Ayrı CSV export (`/api/admin/export/user-totals`).
  - Kullanıcı & proje yönetimi:
    - Kullanıcıyı **aktif/pasif** yapma.
    - Projeyi **aktif/pasif** yapma.
    - Yeni proje ekleme (aktif tüm kullanıcılara otomatik atanır).
  - Manuel düzeltme:
    - Admin, o hafta için herhangi bir **kullanıcı + proje + gün** kaydını, 0–24 saat aralığında düzeltebilir.
    - Günlük toplam yine 24 saati geçemez.

## Deploy (GitHub + Vercel)

1. Bu klasörü GitHub'da bir repo olarak oluşturun.
2. Vercel'de "New Project" → bu repo'yu seçin.
3. Environment Variable olarak:
   - `DATABASE_URL` (PostgreSQL bağlantınız)
4. Build komutu:
   - `npm run build`
5. Vercel, `prisma db push` ve `prisma db seed` komutlarını otomatik çalıştıracak,
   ardından Next.js production build alacaktır.

Giriş URL'leri:

- `/login` – Giriş ekranı
- `/dashboard` – Kullanıcı günlük saat girişi
- `/admin` – Admin panel (sadece admin kullanıcı için)
