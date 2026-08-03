# Futoshiki (Eşitsizlik Bulmacası) Rehberi

**Futoshiki** (Japonca: *Inequality* / Eşitsizlik), Japonya menşeili, sayısal mantık ve eşitsizlik ilişkilerine dayanan sürükleyici bir bulmaca türüdür. Klasik Sudoku'ya benzemekle birlikte, hücreler arasındaki büyüktür (`>`) ve küçüktür (`<`) sembolleriyle tamamen farklı ve derin bir mantıksal yürütme gerektirir.

---

## 1. Oyunun Amacı ve Temel Kuralları

Futoshiki genellikle **$5 \times 5$** boyutundaki bir ızgarada oynanır ($4 \times 4$, $6 \times 6$ veya $7 \times 7$ versiyonları da mevcuttur).

* **Tekrarsız Rakamlar:** $N \times N$'lik bir ızgarada, her satır ve her sütun $1$'den $N$'e kadar olan rakamları içermelidir. Hiçbir rakam aynı satırda veya sütunda tekrarlanamaz.
* **Eşitsizlik Sembolleri:** Komşu hücreler arasında yer alan `<` (küçüktür) ve `>` (büyüktür) sembollerine **kesinlikle uyulmalıdır**. 
  * Örneğin: `[ A ] > [ B ]` ifadesinde, A hüstrisindeki sayı B hüstrisindeki sayıdan mutlaka büyük olmalıdır.
* **Başlangıç İpuçları:** Bazı hücrelerde oyun başında verilmiş sabit rakamlar bulunabilir.

---

## 2. Çözüm Teknikleri ve Mantık Adımları

Futoshiki çözerken rastgele deneme-yanılma yapmak yerine aşağıdaki mantıksal kalıplar kullanılır:

### A. Aşırı Değer Sınırlaması (Extremes Rule)
* **Sembolün Ucu (Küçük Taraf):** `<` sembolünün sivri ucunun gösterdiği hücre asla en büyük rakam ($N$) olamaz.
* **Sembolün Açık Tarafı (Büyük Taraf):** `>` veya `<` sembolünün açık tarafında kalan hücre asla en küçük rakam ($1$) olamaz.

### B. Eşitsizlik Zincirleri (Chain Inequalities)
Birbirine bağlı eşitsizlikler en güçlü ipuçlarını sunar.

> **Örnek ($5 \times 5$ Izgarada):**
> `[ A ] > [ B ] > [ C ] > [ D ]`
> * `A` hücresi en az $4$ veya $5$ olmak zorundadır.
> * `D` hücresi en fazla $1$ veya $2$ olabilir.

### C. Satır ve Sütun Kesişim Eliminasyonu
Bir hücre için birden fazla olasılık varsa, o hücrenin bulunduğu satır ve sütundaki mevcut rakamlar elenerek tek bir olasılığa düşürülür.

---

## 3. Örnek Satır Analizi ($5 \times 5$)

Aşağıdaki gibi bir düzeneğe sahip olduğumuzu varsayalım:

```text
[   ] > [   ] < [ 1 ]   [   ]   [   ]
  A       B       C       D       E