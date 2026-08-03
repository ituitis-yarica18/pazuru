# Slitherlink (Çit Bulmacası) Rehberi

**Slitherlink** (Çit Bulmacası olarak da bilinir), Nikoli tarafından geliştirilmiş, tamamen çizgi bağlantıları ve geometrik mantığa dayanan benzersiz bir ızgara bulmacasıdır. Sayıların etrafındaki sınırları doğru değerlendirerek kapalı tek bir döngü oluşturma esasına dayanır.

---

## 1. Oyunun Amacı ve Temel Kuralları

Slitherlink, kare ızgara noktaları arasında yatay ve dikey çizgiler çizilerek oynanır.

* **Tek Kapalı Döngü:** Amacınız, noktaları birleştirerek **kendisini kesmeyen, dallanmayan tek bir kapalı döngü (halka)** oluşturmaktır.
* **Hücre İpuçları:** Bazı karelerin içinde $0, 1, 2, 3$ sayılarından biri bulunur. Bu sayı, o karenin dört kenarından kaç tanesinin döngünün parçası olması gerektiğini belirtir.
* **Boş Hücreler:** İçinde sayı bulunmayan karelerin kenar sayısı sınırsızdır; $0$'dan $4$'e kadar herhangi bir sayıda çizgiye sahip olabilirler.
* **Yasaklar:** 
  * Döngü hiçbir yerde kesişemez veya çaprazlanamaz.
  * Döngünün dışında bağımsız küçük döngüler veya açık uçlar olamaz.

---

## 2. Temel Çözüm Kriterleri ve Kuralları

### A. Nokta Geçiş Kuralı (Köşe Mantığı)
Bir ızgara noktasına bağlanan çizgi sayısı **ya $0$ ya da $2$** olmak zorundadır. Bir noktadan tek bir çizgi çıkamaz (açık uç oluşamaz) veya üç-dört çizgi birleşemez (dallanma olamaz).

### B. "0" (Sıfır) İpucu Sınırlaması
İçinde $0$ yazan bir hücrenin **dört kenarına da çizgi çekilemez**. Çözüm yaparken $0$'ın etrafındaki tüm kenarlara çarpı (`x`) işareti koyarak bu alanları doğrudan eleyebilirsiniz.

### C. "3" (Üç) İpucu Kalıpları
* **Yan Yana İki 3:** Komşu iki $3$ hücresi varsa, aralarındaki ortak kenar kesinlikle çizgidir. Ayrıca dıştalanan paralel kenarlar da döngüye dahil olur.
* **Çapraz İki 3:** Çapraz duran iki $3$ hücresi varsa, dış köşeleri oluşturan kenarlar kesinlikle döngünün bir parçasıdır.

---

## 3. Örnek Izgara Analizi

Aşağıdaki gibi bir ipucu yerleşimini ele alalım:

```text
  +   +   +   +
    0   3      
  +   +   +   +
    3          
  +   +   +   +