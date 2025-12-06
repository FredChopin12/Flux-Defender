# ⚡ Flux Defender — Realistic Faraday & Lenz Induction Game

Flux Defender adalah game berbasis HTML5 Canvas yang menggunakan konsep **Hukum Faraday** dan **Hukum Lenz** sebagai mekanik inti permainan.  
Game ini dibuat untuk memenuhi proyek fisika berbasis GenAI: membuat game yang mekanik utamanya benar-benar bergantung pada rumus fisika.

---

## 🎮 **Deskripsi Singkat Game**

Pemain menggerakkan **magnet** dengan mouse/touch.  
Saat magnet bergerak melewati **kumparan**, perubahan fluks magnetik menghasilkan **GGL induksi (emf)**, sesuai:

\[
\text{emf} = -\frac{d\Phi}{dt}
\]

GGL induksi inilah yang mengisi energi pada kumparan, dan energi tersebut dipakai untuk:

- Menembak musuh
- Mempertahankan benteng di tengah arena

Selain itu, game ini mengimplementasikan **Hukum Lenz** secara realistis:
ketika induksi tinggi, magnet terasa **lebih berat** / tertahan (simulasi *eddy current braking*).

---

## 🧪 **Konsep Fisika yang Diimplementasikan**

### 1️⃣ **Flux Magnetik (Φ)**  
Flux dihitung menggunakan fungsi Gaussian berdasarkan jarak magnet terhadap kumparan:

\[
\Phi(r) = B_0 \cdot \exp\left( -\frac{(r - r_0)^2}{2\sigma^2} \right)
\]

Dengan:
- \( r \): jarak magnet ke pusat kumparan  
- \( r_0 \): radius kumparan  
- \( \sigma \): lebar Gaussian (ketebalan kumparan)  

Model ini menghasilkan perubahan fluks yang halus dan realistis.

---

### 2️⃣ **GGL Induksi (emf)**  
Emf dihitung numerik menggunakan selisih fluks per waktu:

\[
\text{emf} = - \frac{\Delta \Phi}{\Delta t}
\]

Tanda negatif menunjukkan arah gaya yang **menentang perubahan fluks** (Hukum Lenz).

Pada game:
- Nilai emf yang besar menghasilkan **energi yang lebih banyak**  
- Energi digunakan untuk menembakkan peluru

---

### 3️⃣ **Efek Lenz (Gaya Pengereman)**  
GGL yang besar akan menghasilkan gaya yang menahan gerakan magnet (model eddy current braking):

\[
F_{\text{lenz}} \propto - \lvert \text{emf} \rvert \cdot \vec{v}
\]

Akibatnya:
- Saat magnet digerakkan cepat melewati kumparan → terasa berat  
- Pemain mendapatkan pemahaman intuitif tentang Lenz's Law

---

## 🕹️ **Kontrol Permainan**

| Aksi | Kontrol |
|------|---------|
| Gerakkan magnet | Mouse / Touch |
| Putar meriam | A / D atau ← → |
| Tembak | Spasi (butuh energi) |
| Mulai ulang | Tombol "Mulai" di menu |

---

## 📦 **Teknologi yang Digunakan**

- HTML5 Canvas
- JavaScript (vanilla)
- No frameworks
- Tidak memerlukan server—cukup buka di browser

---

## 🚀 **Cara Menjalankan**

1. Clone repository:
```bash
git clone <repo-url>
