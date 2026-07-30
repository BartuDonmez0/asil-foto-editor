# Asıl — Kayıpsız Web Fotoğraf Editörü

Tarayıcıda çalışan görsel düzenleyici. Kırpma, şeffaf silme ve (isteğe bağlı) AI ile nesne kaldırma işlemleri **orijinal piksel çözünürlüğünde** tutulur. Varsayılan dışa aktarım **PNG** (kayıpsız); JPEG seçilirse kalite **100%** kullanılır.

## Kurulum

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:5173` açılır.

## AI nesne silme (isteğe bağlı)

1. [fal.ai](https://fal.ai) hesabından API anahtarı al.
2. Proje kökünde `.env` oluştur:

```bash
cp .env.example .env
```

3. Anahtarı yaz:

```
VITE_FAL_KEY=fal_xxxxxxxx
```

4. Dev sunucusunu yeniden başlat (`npm run dev`).

Anahtar yoksa kırpma ve fırça ile silme yine çalışır; AI Sil uyarı verir.

Model: `fal-ai/lama` (maske ile inpainting).

## Kullanım

| Araç | Ne yapar |
|------|----------|
| **Aç** | Dosya seç veya alana sürükle-bırak |
| **Gezdir** | Kaydır; tekerlek ile zoom |
| **Kırp** | Alan seç → **Kırpmayı uygula** |
| **Sil** | Fırça ile şeffaf sil (PNG alpha) |
| **AI Sil** | Maske boya → **AI ile sil** |
| **İndir** | PNG veya JPEG olarak kaydet |

Boşluk tuşu ile geçici gezdirme; geri al / ileri al desteklenir.

## Kalite notları

- Düzenleme tam çözünürlüklü çalışma canvas’ında yapılır; ekrandaki görünüm yalnızca önizlemedir.
- Kırpma yeniden örnekleme yapmaz; seçilen pikseller olduğu gibi alınır.
- Tekrar tekrar JPEG kaydetmekten kaçın; ara çıktılar için PNG tercih et.

## Scripts

- `npm run dev` — geliştirme
- `npm run build` — üretim derlemesi
- `npm run preview` — derlenmiş uygulamayı önizle
