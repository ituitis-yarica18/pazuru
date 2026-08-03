# Hashiwokakero (Köprüler) Rehberi

**Hashiwokakero** (genellikle kısaca *Hashi* veya *Köprüler* olarak bilinir), Japonya kökenli, adalar ve onları birbirine bağlayan köprüler mantığına dayanan akıcı bir ızgara bulmacasıdır.

---

## 1. Oyunun Amacı ve Temel Kuralları

Hashiwokakero, üzerinde sayılar bulunan daireler (adalar) içeren dikdörtgen bir alanda oynanır.

* **Adalar ve Köprü Sayısı:** Her halkanın (adanın) içindeki sayı, o adadan çıkan **toplam köprü sayısını** temsil eder.
* **Bağlantı Kuralları:**
  * Köprüler yalnızca yatay veya dikey olarak çekilebilir (çapraz köprü çekilemez).
  * İki ada arasında **en fazla iki adet** köprü kurulabilir (tekli veya çiftli köprü).
  * Köprüler birbirini kesemez veya başka bir adanın üzerinden geçemez.
* **Tek Ağ Kuralı:** Tüm adalar köprüler vasıtasıyla birbirine bağlanmalı ve **bağlantılı tek bir ağ** oluşturmalıdır (hiçbir ada veya ada grubu sistemden izole kalamaz).

---

## 2. Temel Çözüm Teknikleri ve Sınırlamalar

### A. Maksimum Bağlantı Kapasitesi
Bir adanın bağlanabileceği maksimum 4 yön (kuzey, güney, doğu, batı) vardır. Her yöne en fazla 2 köprü çekilebildiği için bir adadan en fazla $8$ köprü çıkabilir.

* **8 Sayılı Ada:** Dört yönünde de komşu ada varsa, her yöne kesinlikle $2$'şer köprü çekilmek zorundadır.
* **7 Sayılı Ada:** Dört yönündeki komşularına en az $1$'er köprü çekilmek zorundadır.
* **4 Sayılı Ada (Köşede):** Eğer bir ada yalnızca $2$ yöne bakabiliyorsa ve değeri $4$ ise, her iki yöne de kesinlikle $2$'şer köprü çekilir.
* **3 Sayılı Ada (Köşede):** Yalnızca $2$ yöne bakabilen bir $3$ adasından, her iki yöne de en az $1$'er köprü gitmek zorundadır.

### B. "1" Sayılı Ada Kısıtlaması
Değeri $1$ olan iki komşu ada arasına tek bir köprü çekilip döngü tamamlanamaz (eğer sistemde başka adalar da varsa), çünkü bu durum o iki adayı ana ağdan izole eder.

---

## 3. Örnek Izgara Analizi

Aşağıdaki gibi bir yerleşim düzenini ele alalım:

```text
 (4) ------- (8) ------- (3)
              |
             (2)