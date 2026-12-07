# Medlemssystem – så sätter du upp det (ca 10 min)

Gratis system med Google-kalkylark + automatiska mejl.

## Så fungerar det

1. Personen fyller i ansökan på hemsidan → **Gå vidare till betalning**.
2. Personen swishar 250 kr. Meddelandet fylls i automatiskt med **namn + personnummer**.
3. Personen kryssar i "Jag har betalat" → **Skicka ansökan**. Först nu skickas ansökan in.
4. Automatiskt:
   - Ansökan hamnar som en ny rad i kalkylarket med status **Under granskning**.
   - **Medlemmen** får mejl: "Ansökan inskickad, betald och under granskning".
   - **Föreningen** får mejl med alla uppgifter och vilket Swish-meddelande man ska leta efter.
5. Kassören tittar i Swish/banken, hittar betalningen med samma namn + personnummer,
   och kryssar i **Betalning OK** i kalkylarket.
6. Automatiskt: status blir **Medlem** och medlemmen får ett **välkomstmejl**.

> Varför måste kassören kryssa i manuellt? En vanlig Swish (förening/företag) kan inte
> berätta för hemsidan att någon har betalat. Det kräver **Swish Handel** via banken
> (avtal, certifikat, en server och avgifter). Med namn + personnummer i meddelandet
> tar avstämningen bara några sekunder per person.

---

## Steg 1 – Skapa kalkylarket

1. Logga in på Google med det konto som föreningens mejl ska skickas från.
2. Gå till <https://sheets.new> och döp arket till t.ex. **VCFF Medlemmar**.
3. Meny: **Tillägg → Apps Script**.

## Steg 2 – Klistra in koden

1. Ta bort allt som står i `Kod.gs`.
2. Klistra in hela innehållet från [`backend/apps-script.gs`](backend/apps-script.gs).
3. Ändra `FORENING_EPOST` högst upp till föreningens riktiga e-post.
4. Spara (💾).

## Steg 3 – Kör installationen en gång

1. Välj funktionen **installera** i listan bredvid ▶ Kör, och tryck **Kör**.
2. Google frågar om behörighet → välj kontot → **Avancerat → Gå till projektet (osäkert)** → **Tillåt**.
   (Det står "osäkert" bara för att du själv skrivit skriptet.)
3. Nu finns ett blad som heter **Ansökningar** i kalkylarket.

## Steg 4 – Publicera som webbapp

1. **Implementera → Ny implementering**.
2. Kugghjulet → **Webbapp**.
3. *Kör som:* **Jag**. *Vem har åtkomst:* **Alla**.
4. **Implementera** → kopiera **webbappens URL** (slutar på `/exec`).

## Steg 5 – Koppla hemsidan

Öppna `script.js` och fyll i högst upp:

```js
swishNummer: "123 456 78 90",   // föreningens riktiga Swish-nummer
bankgiro: "123-4567",
epost: "info@vcff.se",
formEndpoint: "https://script.google.com/macros/s/....../exec",
```

Spara och ladda upp till GitHub (eller be Claude göra det).

## Steg 6 – Testa

Gör en testansökan med din egen e-post. Kolla att:
- en rad dyker upp i kalkylarket,
- du får bekräftelsemejlet och föreningen får sitt mejl,
- när du kryssar i **Betalning OK** byter status till **Medlem** och välkomstmejlet kommer.

Radera testraden efteråt.

---

### Bra att veta
- Gmail-konton kan skicka ca **100 mejl/dag** via skriptet, vilket räcker gott.
- Ändrar du i skriptet senare: **Implementera → Hantera implementeringar → Redigera → Ny version**,
  annars används den gamla koden.
- Kalkylarket innehåller personuppgifter – dela det bara med styrelsen.
