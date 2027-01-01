# Resultatkollen

[Öppna Resultatkollen](https://morgansundsvallmakers.github.io/resultatkollen/)

Resultatkollen bedömer en Excel-sammanställning med individuella tävlingsresultat och kompletterar varje rad med högsta uppfyllda märkesfordring. Syftet är att underlätta klubbens årliga märkeshantering, inte att automatiskt besluta om eller beställa märken.

## Användning

1. Samla resultat i en Excel-fil enligt kolumnerna nedan.
2. Öppna sidan och välj eller dra in filen.
3. Granska bedömningarna. Filtrera på exempelvis namn, gren, grupp, arrangörskrets och fordring. Flera filtervärden kan väljas samtidigt. Kolumner kan döljas och sorteras.
4. Komplettera saknad maxpoäng för poängfält där den är känd.
5. Ladda ned Excel-filen med bedömningar. Originalfilen ändras inte.

All bearbetning sker lokalt i webbläsaren. Ingen inloggning, backend eller överföring av resultat behövs. Filter, sortering och kolumnval påverkar förhandsvisningen, inte vilka rader som exporteras. Exporten behåller ursprungsradernas ordning, befintliga kolumner och märkesgrundande delresultat samt lägger till eller uppdaterar **Högsta fordring** och, vid behov, **Maxpoäng**.

## Excel-format

Använd vanlig okrypterad `.xlsx` (högst 35 MB). Rubrikraden behöver inte ligga på rad 1: appen letar efter en rubrikrad bland de första 60 raderna på varje blad. Den känner igen rubriker oberoende av versaler, accenter och vissa alternativa benämningar. Kolumnordningen är inte tekniskt låst.

Rekommenderad ordning för klubbens sammanställning:

| Kolumn | Innehåll |
| --- | --- |
| Källa | Länk till originalresultat, gärna med sidnummer. |
| Datum | Tävlingsdatum som Excel-datum eller ISO-datum. |
| Namn | Skyttens namn. Viktigt i klubbsammanställningar. |
| Tävling | Tävlingsnamn. |
| Gren | Precision, Fält, Poängfält eller Militär snabbmatch. |
| Grupp | A, AO, B, C eller R där grenen stöder gruppen. |
| Klass | Tävlingsklass enligt resultatlistan. |
| Plac. | Placering enligt resultatlistan. Lämna tomt om den saknas. |
| Poäng | Ordinarie totalpoäng vid precision och militär snabbmatch. |
| Fältresultat | Träffar i vanligt fält, exempelvis `39/21` eller `39`; poäng vid poängfält, exempelvis `43p` eller `43`. |
| X | Rapporterat antal X. |
| Antal serier | Totalt antal serier vid precision. |
| Antal stationer | Antal stationer vid fält. |
| Maxpoäng | Högsta möjliga poäng; särskilt nödvändig vid poängfält. |
| Standardmedalj | Brons eller Silver enligt originalresultatlistan. |
| Arrangörskrets | Exempelvis Y, X eller Z. |
| Märkesgrundande poäng | Valfritt delresultat vid precision, när det skiljer sig från totalresultatet. |
| Märkesgrundande antal serier | Antal serier som motsvarar det märkesgrundande delresultatet. |
| Anmärkning | Källavvikelser, specialfall och annan relevant information. |

Rubrikerna Gren, Grupp/Vapengrupp och Poäng eller Fältresultat behövs för att ett resultatblad ska hittas. Övriga uppgifter behövs beroende på gren. Alla kolumner måste inte finnas i en äldre fil. Uppgifter som inte är kända lämnas tomma, inte som noll. Lagresultat och upprepade listor ska inte bli extra individuella starter.

## Bedömningsregler

Beräkningskoden kommer från [Märkeskollen](https://github.com/morgansundsvallmakers/markeskollen) och finns lokalt kopierad i `js/markeskollen.js`. Där finns gränsvärden och algoritmer. Det är den koden som är appens beräkningskälla; undvik att skapa parallella, manuella gränsvärdestabeller i gränssnittet.

- **Precision:** poäng och antal serier. A, B och C stöds; AO bedöms som A. Fasta gränsvärden för 6, 7 och 10 serier har hämtats från Märkeskollen. För 8 och 9 serier används den överenskomna regeln `Math.ceil(gränsFörTio * antalSerier / 10)`, separat för varje valör och vapengrupp. Uppåtavrundning gör att heltalspoängen måste nå den beräknade gränsen. De befintliga fasta gränserna lämnas oförändrade. Andra serieantal saknar stöd tills en verifierad regel införts.
- **Fält:** antal träffar (första talet om resultatet skrivs träffar/mål) och antal stationer. Stöd för 6–10 stationer.
- **Poängfält:** poängen jämförs med maxpoängen för den aktuella tävlingen. Maxpoäng får inte uppskattas från vinnande skytts resultat. Om uppgiften är okänd markeras raden som ej bedömbar.
- **Militär snabbmatch:** totalpoäng, enligt gränsvärdena i Märkeskollen.
- **AO:** A optik normaliseras till A vid bedömningen, men originalgruppen behålls i listan.
- **Standardmedalj:** är en separat uppgift från resultatkällan, aldrig samma sak som en uppfylld brons- eller silverfordring. Appen beräknar inte nya standardmedaljer.
- **Avbruten/oklar omfattning:** anmärkningar om avbrott, vapenfel eller oklart genomförande leder till Kan inte bedömas; även saknade, ogiltiga eller ej stödda indata ger denna status.

En rad får Ingen nivå, Brons, Silver, Guld eller Kan inte bedömas. Statusen betyder högsta beräknade *delfordring* på den starten; övriga villkor för ett faktiskt märke (t.ex. antal godkända tävlingar, tidigare märken och giltighet) behöver hanteras separat. Kontrollera alltid aktuella regler i Svenska Pistolskytteförbundets Skjuthandbok och aktuella tävlingsunderlag. Regeln för 8 och 9 serier är ett uttryckligt projektbeslut, inte ett självständigt verifierat citat ur handboken.

### Delresultat och specialfall

Vid precision används normalt Poäng + Antal serier. Om någon av de märkesgrundande kolumnerna fylls i måste båda vara giltiga. Då används det särskilda delresultatet i stället. Det får inte överstiga totalresultatet eller dess omfattning. Om båda är tomma används ordinarie resultat. Fältskytte och övriga grenar påverkas inte av de två precisionskolumnerna.

- **Långmatchen 2026:** hela tävlingen omfattar 20 serier. De första 6 är standardmedaljgrundande enligt [inbjudan](https://ypistol.se/rc_images/inbjudan_till_l_ngmatchen_2026.pdf) och återfinns separat i [resultatlistan](https://ypistol.se/rc_images/l_ngmatchen_2026___v3.pdf). Lagra 20-seriersresultatet i de ordinarie kolumnerna, summan för serie 1–6 i Märkesgrundande poäng och 6 i Märkesgrundande antal serier. För märkeshanteringen bedömer appen det delresultatet. Kontrollera upplägget för varje nytt år.
- **Forsträffen 2026:** åtta precisionsserier, maxpoäng 400; hela det registrerade resultatet bedöms enligt 8-seriersregeln. Uppgifterna behöver inte ändras för att bedömningen ska fungera.
- **Final/cup:** om grundomgången är den märkesgrundande delen och hela tävlingsresultatet redovisas separat ska grundresultatet och dess omfattning användas i delresultatkolumnerna. Om endast grundresultatet redan har registrerats som ordinarie resultat behöver delresultatet inte dupliceras. Registrera aldrig en cupdublett som en ytterligare individuell start.

## Arbetsflöde för årlig insamling

Insamlingen är fristående från Resultatkollen. Appen läser bara en strukturerad Excel-fil; den hämtar inte själv PDF-listor, mejl eller Drive-filer.

- Utgå från offentliga resultatlistor från [Ypistol](https://ypistol.se/) och relevanta tävlingar i angränsande X- och Z-kretsar. Ypistol har årsvisa inbjudnings- och resultatsidor (exempel: [2026](https://ypistol.se/inbjudningar_2026.html)); leta upp rätt år. Vidarebefordrade inbjudningar och resultat hanteras även via klubbens separata bevakningsrutin.
- Arkivera en oförändrad kopia av varje originalresultat i klubbens befintliga Drive-struktur, under rätt år och arrangörskrets. Länka till den faktiska källan från varje resultatrad.
- Extrahera alla relevanta individuella starter för klubbens skyttar. Håll isär vapengrupp, gren och klass; ta bort enbart verkliga dubbelregistreringar, inte olika starter.
- Kontrollera omfattning, maxpoäng och eventuella märkesgrundande delar mot resultatlistor, tävlingsinbjudningar och arrangörens uppgifter. Skilj på vanligt fält och poängfält. Markera saknade uppgifter och be vid behov arrangören komplettera dem.
- Kontrollera stavningsvarianter mot klubbens skyttar, standardmedaljer mot originalet och att källhänvisningar fungerar. Bevara avvikande originaluppgifter i Anmärkning.
- Uppdatera årssammanställningen och kör sedan Resultatkollen. Behåll källdata och beräknad export som skilda steg.

Insamlingen kan utföras manuellt eller med AI-stöd. Excel-formatet är gränssnittet mellan insamlingen och bedömningskoden och ska därför vara stabilt. Publicera inte klubbens kompletta resultatregister, mejl, arkivvägar eller andra privata uppgifter i detta kodrepo.

## Underhåll

| Fil | Ansvar |
| --- | --- |
| `index.html` | Gränssnitt, tabellhuvuden, filter och CSS. |
| `js/app.js` | Kolumnalias, Excel-import, validering, val av bedömningsunderlag, filter, sortering och export. |
| `js/markeskollen.js` | Kopia av Märkeskollens beräkningslogik och gränsvärden. |
| `js/xlsx.js` | ZIP/Open XML-läsning och skrivning i webbläsaren. |

Statisk GitHub Pages-sida utan byggsteg. För lokal utveckling, servera repots rot med t.ex. `python -m http.server 8000` och öppna `http://localhost:8000`. Undvik `file://` eftersom ES-moduler kan blockeras. Vid ändring av JS uppdateras vid behov versionsparametrarna i modulimporterna och `index.html` för att undvika gammal webbläsarcache. Efter publicering, testa den verkliga Pages-sidan med en representativ provfil.

Vid regeländring: uppdatera först Märkeskollen eller jämför dess version, överför motsvarande ändringar till den lokala kopian och testa båda. Bevara Resultatkollens särskilda hantering av AO och delresultat. Stödet omfattar vanliga okrypterade .xlsx-filer; .xls, ZIP64 och krypterade filer stöds inte. Exportstöd för alla avancerade Excel-funktioner är inte garanterat.

### Regressionstest vid ändringar

Använd syntetiska testdata utan riktiga personuppgifter:

| Fall | Inmatning | Förväntad bedömning |
| --- | --- | --- |
| Precision, ordinarie | C, 7 serier, 300 p | Silver |
| Precision, 8 serier | B, 8 serier, 291 p | Brons |
| Precision, 8 serier | C, 8 serier, 363 p | Silver |
| Långmatchsliknande resultat | C, 20 serier / 913 p, delresultat 6 serier / 275 p | Silver, grundad på delresultatet |
| Ofullständigt delresultat | C, delpoäng utan antal serier | Kan inte bedömas |
| Delresultat utanför omfattningen | C, 6 serier / 301 p | Kan inte bedömas |
| Poängfält utan maxpoäng | C, 43 p, maxpoäng saknas | Kan inte bedömas |

Testa varje valör precis vid gränsen och en poäng under för 8 respektive 9 serier. Bekräfta att 6, 7 och 10-seriersgränserna inte ändrats. Testa också AO mot A, nollvärden, standardmedaljkolumnen, flera blad, flervalsfilter, sortering, kolumnval och export. Öppna den exporterade Excel-filen och kontrollera att samtliga rader, källänkar, originalresultat och delresultat är kvar. Läs sedan in exporten på nytt.

Dokumentationen beskriver läget efter uppdateringarna 2027-01-01. Uppdatera denna fil när Excel-kontraktet eller bedömningsreglerna ändras.
