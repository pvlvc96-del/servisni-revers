# Servisni revers: puštanje u rad

Nazivi u Supabase meniju mogu malo da se razlikuju, jer ih povremeno menjaju.

## 1. GitHub (proba)
1. Napravi nov repozitorijum, npr. `servisni-revers`.
2. **Add file > Upload files**: prevuci sve iz ovog foldera, zajedno sa folderima `vendor` i `supabase`.
3. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
4. Za minut-dva aplikacija je na `https://TVOJE-IME.github.io/servisni-revers/`.

Do koraka 2 radi u probnom režimu: podaci su samo na tom uređaju.

## 2. Zajednička baza (Supabase)
1. Napravi **nov projekat**, odvojen od Korpe, u evropskom regionu (npr. Frankfurt).
   Lozinku baze sačuvaj kod sebe, a ne na GitHub-u.
2. **SQL Editor**: nalepi ceo `supabase/baza.sql` i klikni **Run**. Treba da piše „Success“.
3. **Authentication > Sign In / Providers**: isključi **Allow new users to sign up**, da niko ne može sam da napravi nalog.
4. **Authentication > URL Configuration**: u **Site URL** upiši link aplikacije sa GitHub-a (za „Zaboravljena lozinka“).
5. **Authentication > Users > Add user > Create new user**, za svakog od vas trojice:
   - mejl osobe (služi samo kao korisničko ime za prijavu)
   - početna lozinka, bar 10 znakova i različita za svakoga
   - uključi **Auto Confirm User**
6. **SQL Editor**: upiši prave mejlove u ovaj upit i klikni **Run**:

```sql
insert into public.korisnici (uid, ime)
select id, case email
  when 'milan@primer.rs'    then 'Milan Pavlović'
  when 'marko@primer.rs'    then 'Marko'
  when 'vladimir@primer.rs' then 'Vladimir'
end
from auth.users
where email in ('milan@primer.rs', 'marko@primer.rs', 'vladimir@primer.rs');
```

   Ime kako ga ovde upišeš (npr. sa prezimenom) pojavljuje se u istoriji reversa.
   Proveri u **Table Editor > korisnici** da postoje 3 reda.
7. U podešavanjima projekta (**Project Settings > API Keys** / **Data API**) uzmi **Project URL** i **publishable** ključ.
   U `config.js` zameni `window.SUPABASE = null;` sa:
   `window.SUPABASE = { url: "https://xxxx.supabase.co", kljuc: "sb_publishable_..." };`
8. Otpremi izmenjen `config.js` na GitHub.

Publishable ključ sme da bude javan, jer podatke štite prijava i pravila iz `baza.sql`.
Ključ **secret / service_role**, lozinku baze i lozinke korisnika nikad ne stavljaj na GitHub.

### Prva prijava
Svakom kolegi lično ili telefonom javi njegov mejl i početnu lozinku. Ne šalji ih mejlom ni porukom.
Posle prve prijave aplikacija traži da izabere svoju lozinku. Dok to ne uradi, ne vidi reverse.

## 3. Obaveštavanje klijenta
„Obavesti“ i „Vrati mašinu“ preuzmu PDF i ponude gotov tekst za kopiranje. Mejl šalješ sam, iz svog mejl programa. Aplikacija ne šalje mejlove i nije povezana ni sa jednim sandučetom.

## 4. Na telefonu
- iPhone: Safari > Podeli > **Dodaj na početni ekran**
- Android: Chrome > meni > **Dodaj na početni ekran**

## Dobro je znati
- Za rad treba internet. Ako signal nestane tokom unosa novog reversa, unos ostaje sačuvan na uređaju.
- Besplatan Supabase pauzira projekat posle oko nedelju dana bez aktivnosti (npr. praznici). Podaci ostaju, a projekat se ponovo pokreće iz Supabase konzole.
- Besplatan plan nema automatske rezervne kopije. Povremeno klikni „Izvezi sve za Excel (CSV)“ na dnu liste.
- Nov kolega: koraci 2.5 i 2.6 (u upitu ostavi samo njegov red). Ukidanje pristupa: obriši njegov red u `korisnici` i nalog u Authentication.
- Nazivi statusa i tekstovi mejlova menjaju se u `config.js`.
