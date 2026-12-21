# Servisni revers: puštanje u rad

Nazivi u Supabase meniju mogu malo da se razlikuju, jer ih povremeno menjaju.

## 1. GitHub (proba)
1. Napravi nov repozitorijum, npr. `servisni-revers`.
2. **Add file > Upload files**: prevuci sve iz ovog foldera, zajedno sa folderima `vendor` i `supabase`.
3. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
4. Za minut-dva aplikacija je na `https://TVOJE-IME.github.io/servisni-revers/`.

Do koraka 2 radi u probnom režimu: podaci su samo na tom uređaju.

## 2. Zajednička baza (Supabase)
1. Napravi **nov projekat**, odvojen od Korpe, u evropskom regionu.
2. **SQL Editor**: nalepi ceo `supabase/baza.sql` i klikni **Run**.
3. **Authentication > Sign In / Providers**: isključi **Allow new users to sign up**.
4. **Authentication > URL Configuration**: u **Site URL** upiši adresu aplikacije sa GitHub-a (potrebno za „Zaboravljena lozinka“).
5. **Authentication > Users > Add user**: napravi tri naloga (uključi **Auto Confirm User**). Mejl ovde služi samo kao korisničko ime za prijavu i ne mora biti firmin.
6. **Table Editor > korisnici > Insert row**, po jedan red za svaku osobu: `uid` = User UID iz prethodnog koraka, `ime` = ime i prezime.
7. Iz podešavanja projekta uzmi **Project URL** i **publishable** ključ, pa ih upiši u `config.js`:
   `window.SUPABASE = { url: "https://xxxx.supabase.co", kljuc: "sb_publishable_..." };`
8. Otpremi izmenjen `config.js` na GitHub.

Publishable ključ sme da bude javan, jer podatke štite prijava i pravila iz `baza.sql`.
Ključ **secret / service_role** i lozinke nikad ne stavljaj na GitHub.

## 3. Obaveštavanje klijenta
„Obavesti“ i „Vrati mašinu“ preuzmu PDF i ponude gotov tekst za kopiranje. Mejl šalješ sam, iz svog mejl programa. Aplikacija ne šalje mejlove i nije povezana ni sa jednim sandučetom.

## 4. Na telefonu
- iPhone: Safari > Podeli > **Dodaj na početni ekran**
- Android: Chrome > meni > **Dodaj na početni ekran**

## Dobro je znati
- Za rad treba internet. Ako signal nestane tokom unosa novog reversa, unos ostaje sačuvan na uređaju.
- Besplatan Supabase pauzira projekat posle oko nedelju dana bez aktivnosti (npr. praznici). Podaci ostaju, a projekat se ponovo pokreće iz Supabase konzole.
- Besplatan plan nema automatske rezervne kopije. Povremeno klikni „Izvezi sve za Excel (CSV)“ na dnu liste.
- Nov kolega: koraci 2.5 i 2.6. Ukidanje pristupa: obriši njegov red u `korisnici` i nalog u Authentication.
- Nazivi statusa i tekstovi mejlova menjaju se u `config.js`.
