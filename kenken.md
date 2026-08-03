# KenKen (Calcudoku) Rehberi

**KenKen** (aynı zamanda *Calcudoku* veya *Mathdoku* olarak da bilinir), 2004 yılında Japon matematik öğretmeni Tetsuya Miyamoto tarafından zihinsel aritmetik ve mantık yürütme becerilerini geliştirmek amacıyla tasarlanmış bir ızgara bulmacasıdır.

---

## 1. Oyunun Amacı ve Temel Kuralları

KenKen genellikle **$3 \times 3$'ten $9 \times 9$'a kadar** değişen boyutlardaki kare ızgaralarda oynanır.

* **Tekrarsız Rakamlar:** $N \times N$'lik bir ızgarada, her satır ve her sütun $1$'den $N$'e kadar olan rakamları tam olarak birer kez içermelidir (Sudoku kuralı).
* **Kafesler (Cages):** Izgara, kalın çizgilerle ayrılmış hücre gruplarına (kafeslere) bölünmüştür.
* **Hedef Sayı ve İşlem:** Her kafesin sol üst köşesinde bir hedef sayı ve bir matematiksel işlem sembolü ($+$, $-$, $\times$, $\div$) yer alır.
  * Kafes içindeki rakamlar, belirtilen aritmetik işlem uygulandığında tam olarak o **hedef sayıyı** vermelidir.
  * *Örnek:* $12\times$ ifadesi bulunan 2 hücrelik bir kafese çarpımları $12$ olan rakamlar ($3$ ve $4$ gibi) yazılmalıdır.
* **Tek Hücreli Kafesler:** İşlem sembolü bulunmayan tek hücreli kafeslerde doğrudan köşede yazan sayı hücreye yerleştirilir.
* **Kafes İçi Rakam Tekrarı:** Aynı kafes içindeki rakamlar, farklı satır ve sütunlarda kaldıkları sürece **tekrarlanabilir** (örneğin "L" şeklindeki bir kafeste aynı rakam yer alabilir).

---

## 2. Temel Çözüm Teknikleri ve Mantık Adımları

### A. Tek Seçenekli (Benzersiz) Çarpım ve Bölüm Kafesleri
* **Bölme Kafesleri:** Bölme işlemleri her zaman 2 hücreden oluşur. 
  * $6 \times 6$'lık bir oyunda $3\div$ kafesi için olası çiftler: $(6, 2)$ veya $(3, 1)$.
* **Asal Çarpım Kafesleri:** Asal çarpanlar hedef kombinasyonlarını ciddi şekilde kısıtlar.
  * $6 \times 6$'lık bir oyunda 2 hücreli $35\times$ kafesi yalnızca $(5, 7)$ alabilir.

### B. Satır/Sütun Toplamı Kuralı (Rule of 45)
$N \times N$'lik bir oyunda $1$'den $N$'e kadar olan sayıların toplamı sabittir:
* $4 \times 4$ için satır toplamı = $1 + 2 + 3 + 4 = 10$
* $6 \times 6$ için satır toplamı = $1 + 2 + 3 + 4 + 5 + 6 = 21$

Bir satırdaki veya sütundaki tüm kafeslerin toplamı biliyorsa, açıkta kalan tek hücrenin değeri doğrudan matematiksel çıkarma ile bulunur.

---

## 3. Örnek Kafes Analizi ($4 \times 4$)

Aşağıdaki gibi bir kafes düzenini ele alalım:

```text
+-------------------+
|  [ 7+ ]           |
|  [    ]   [    ]  |
+-------------------+
|  [ 2÷ ]           |
|  [    ]   [    ]  |
+-------------------+