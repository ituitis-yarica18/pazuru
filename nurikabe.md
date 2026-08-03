# Nurikabe (Ada ve Deniz Bulmacası) Rehberi

**Nurikabe** (Japon mitolojisindeki görünmez duvar ruhundan adını alır), Nikoli tarafından geliştirilmiş, alan boyama ve ikili mantık yürütmeye dayanan derinlikli bir ızgara bulmacasıdır.

---

## 1. Oyunun Amacı ve Temel Kuralları

Nurikabe, içinde bazı sayılar bulunan kare bir ızgarada oynanır. Amacınız hücreleri **beyaz (ada)** veya **siyah (deniz)** olarak işaretlemektir.

* **Adaların Boyutu:**
  * Her ada (beyaz hücre grubu) içinde **tam olarak bir adet sayı** barındırmalıdır.
  * Adadaki toplam beyaz hücre sayısı, içindeki sayıya eşit olmak zorundadır.
  * Adalar yalnızca yatay ve dikey olarak komşu hücrelerden oluşur (çapraz temas ada birleştirmez).
  * Farklı iki ada birbiriyle dikey veya yatay olarak temas edemez; aralarında en az bir siyah hücre (deniz) bulunmalıdır.
* **Denizin Bütünlüğü:**
  * Tüm siyah hücreler (deniz) birbirine dikey veya yatay olarak bağlı **tek bir bütün** oluşturmalıdır.
  * Siyah hücreler hiçbir yerde **$2 \times 2$'lik bloklar** (göl/havuz) oluşturamaz.

---

## 2. Temel Çözüm Teknikleri ve Sınırlamalar

### A. Adaların Ayrılması (Deniz Çitleri)
İki sayı içeren hücre dikey veya yatay olarak yan yanaysa ya da arada tek bir hücre varsa, adaların birleşmesini önlemek için aralarındaki hücreler **kesinlikle siyah (deniz)** yapılmalıdır.

### B. "1" Sayılı Ada Kuralı
İçinde $1$ yazan bir ada tek bir hücreden oluşur. Bu nedenle $1$'in etrafındaki dört komşu hücre (kuzey, güney, doğu, batı) **doğrudan siyah** yapılır.

### C. $2 \times 2$ Siyah Blok Yasağı
Eğer $2 \times 2$'lik bir alanın 3 hücresi siyah olmuşsa, bu alanın göle dönüşmesini engellemek için **4. hücre kesinlikle beyaz (ada)** yapılmalıdır.

### D. Denizin Tıkanmaması (Ulaşılabilirlik)
Hiçbir siyah hücre grubu beyaz hücreler tarafından hapsedilip ana denizden izole edilemez. Siyah alanların tek bir hat halinde devam etmesi için açık uçlar uzatılmalıdır.

---

## 3. Örnek Izgara Analizi

Aşağıdaki gibi bir ipucu dizilimini ele alalım:

```text
[ 1 ]   [   ]   [ 3 ]