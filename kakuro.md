# Kakuro (Sayısal Çengelli Bulmaca) Rehberi

**Kakuro** (Japonca: *Kakkuro*), kelime bulmacaları ile matematiksel mantığı birleştiren klasiklerdendir. "Sayısal Çengelli Bulmaca" olarak da bilinen Kakuro, toplama kombinasyonları ve alan daraltma mantığına dayanır.

---

## 1. Oyunun Amacı ve Temel Kuralları

Kakuro, tıpkı geleneksel çengelli bulmaca gibi siyah (veya çapraz çizgili) ve beyaz hücrelerden oluşan bir ızgarada oynanır.

* **Sayı Blokları:** Çapraz bölünmüş siyah hücrelerde yer alan sayılar, kendilerine komşu olan sağdaki (yatay) veya aşağıdaki (dikey) beyaz hücre bloğunun **toplam hedefini** gösterir.
* **Geçerli Rakamlar:** Beyaz hücrelere yalnızca **$1$'den $9$'a kadar** olan tek haneli rakamlar yazılabilir.
* **Tekrar Yasağı:** Bir toplam bloğu içinde (yan yana veya üst üste gelen kesintisiz beyaz hücre dizisinde) **aynı rakam birden fazla kez kullanılamaz**.
  * *Örnek:* Toplamı $4$ olan $2$ hücrelik bir bloğa $2 + 2$ yazılamaz; mutlaka $1 + 3$ veya $3 + 1$ şeklinde doldurulmalıdır.

---

## 2. Temel Çözüm Mantığı ve Kombinasyonlar

Kakuro çözerken belirli toplamlar ve hücre sayıları benzersiz rakam kombinasyonları oluşturur. Bu kombinasyonları bilmek bulmacayı çözmenin anahtarıdır:

### A. Benzersiz (Tek Seçenekli) Toplamlar
* **$2$ Hücreli Bloklar:**
  * Toplam = $3 \rightarrow (1, 2)$
  * Toplam = $4 \rightarrow (1, 3)$
  * Toplam = $16 \rightarrow (7, 9)$
  * Toplam = $17 \rightarrow (8, 9)$
* **$3$ Hücreli Bloklar:**
  * Toplam = $6 \rightarrow (1, 2, 3)$
  * Toplam = $7 \rightarrow (1, 2, 4)$
  * Toplam = $23 \rightarrow (6, 8, 9)$
  * Toplam = $24 \rightarrow (7, 8, 9)$

### B. Yatay ve Dikey Kesişim Analizi
Bir beyaz hücre, hem yatay bir bloğun hem de dikey bir bloğun parçasıdır. Hücreye yazılabilecek rakam, her iki bloğun olası rakamlarının kesişimi olmak zorundadır.

> **Örnek Kesişim:**
> * Yatay blok: $2$ hücrelik toplamı $3$ olan blok $\rightarrow$ Olasılıklar: $\{1, 2\}$
> * Dikey blok: $2$ hücrelik toplamı $17$ olan blok $\rightarrow$ Olasılıklar: $\{8, 9\}$
> * Eğer kesişim hücresinin alabileceği değerler incelenirse ve dikey blok için diğer hücre biliniyorsa veya sınırlama varsa, iki kümenin ortak elemanları üzerinden kesin rakam elde edilir.

---

## 3. Örnek Blok Analizi

Aşağıdaki gibi bir kesişim olduğunu varsayalım:

```text
       [Dikey: 16 (2 hücre)]
                 |
[Yatay: 4] -- [ Hücre X ] -- [ Hücre Y ]
(2 hücre)        |
              [ Hücre Z ]