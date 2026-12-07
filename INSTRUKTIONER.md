# Bekräftelsemejl med EmailJS – så sätter du upp det (ca 5 min)

Gratis (200 mejl/månad ≈ 100 ansökningar, eftersom varje ansökan skickar två mejl).

## Så fungerar det

1. Personen fyller i ansökan → **Gå vidare till betalning**.
2. Personen swishar 250 kr. Meddelandet fylls i automatiskt med **namn + personnummer**.
3. Personen kryssar i "Jag har betalat" → **Skicka ansökan**. Först nu skickas ansökan in.
4. Automatiskt skickas två mejl:
   - **Medlemmen**: "Ansökan mottagen, betald och under granskning".
   - **Föreningen**: alla uppgifter + vilket Swish-meddelande du ska leta efter.
5. Du hittar betalningen i Swish/banken (samma namn + personnummer) och **svarar på mejlet**
   med ett välkomnande. Svara-knappen går direkt till medlemmen.

> Tips: skapa en mapp/etikett "Medlemmar" i mejlen och flytta dit varje godkänd ansökan –
> då har du medlemsregistret samlat.

---

## Steg 1 – Konto och mejltjänst

1. Skapa ett gratiskonto på <https://www.emailjs.com>.
2. **Email Services → Add New Service → Gmail** (eller Outlook) → logga in med kontot
   som mejlen ska skickas från, helst föreningens → **Create Service**.
3. Notera **Service ID** (t.ex. `service_abc123`).

## Steg 2 – Mejlmall till medlemmen

1. **Email Templates → Create New Template**.
2. Under **Settings** på mallen: ändra **Template ID** till `vcff_medlem`.
3. Fyll i:
   - **Subject:** `Din medlemsansökan till VCFF är mottagen`
   - **To Email:** `{{epost}}`
   - **From Name:** `VCFF`
   - **Reply To:** föreningens e-post
4. I innehållet: klicka på **<> (Code)**, ta bort allt och klistra in hela
   [`mejlmallar/medlem.html`](mejlmallar/medlem.html). **Save**.

## Steg 3 – Mejlmall till föreningen

1. **Create New Template** igen, **Template ID** `vcff_forening`.
2. Fyll i:
   - **Subject:** `Ny medlemsansökan: {{namn}} – kolla Swish "{{swish_meddelande}}"`
   - **To Email:** föreningens e-post (skriv adressen)
   - **From Name:** `VCFF hemsida`
   - **Reply To:** `{{epost}}`
3. Klistra in [`mejlmallar/forening.html`](mejlmallar/forening.html) i kodvyn. **Save**.

## Steg 4 – Säkerhet (rekommenderas)

**Account → Security**: lägg till `markusfson97.github.io` (och er riktiga domän senare)
under tillåtna domäner, så kan ingen annan sida använda ert konto.

## Steg 5 – Koppla hemsidan

Hämta **Public Key** under **Account → General** och fyll i högst upp i `script.js`:

```js
emailjs: {
  publicKey: "din-public-key",
  serviceId: "service_abc123",
  ...
},
```

Fyll även i riktigt Swish-nummer, bankgiro och e-post när ni har dem. Spara och ladda upp
till GitHub (eller be Claude göra det).

## Steg 6 – Testa

Gör en testansökan med din egen e-post och kontrollera att båda mejlen kommer fram
(titta även i skräpposten första gången).
