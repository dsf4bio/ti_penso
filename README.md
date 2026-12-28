# Ti penso

Sito di idee regalo con link affiliati Amazon: <https://www.tpenso.online/>

Le pagine non si scrivono a mano. Si modificano i file in `dati/` e Vercel rigenera tutto il sito a ogni salvataggio su GitHub. Se c'è un errore la pubblicazione si ferma, online resta la versione precedente e nel log di Vercel trovi scritto cosa sistemare.

## Prodotti: `dati/prodotti.json`

Cerca il nome del prodotto e cambia quello che serve.

| Campo | Cosa scrivere |
|---|---|
| `id` | Nome breve unico, minuscole e trattini. Non cambiarlo: serve alle liste salvate dai visitatori |
| `mostra` | `true` per mostrarlo, `false` per nasconderlo senza cancellarlo |
| `nome` | Nome breve |
| `perche` | Una frase: perché è un buon regalo |
| `per` | Uno o più tra `lei`, `lui`, `bambini`, `tech`, `gaming`, `casa`, `fuori` |
| `occasioni` | Zero o più tra `san-valentino`, `festa-del-papa`, `festa-della-mamma`, `natale` |
| `prezzo` | Numero col punto, senza virgolette: `49.99`. Sul sito si vede solo la fascia |
| `controllato` | Giorno in cui hai controllato il prezzo: `2026-12-28` |
| `link` | Il tuo link affiliato, usato così com'è |
| `foto` | Indirizzo della foto, oppure `""` per usare solo il disegno |
| `disegno` | Uno dei nomi in `sorgenti/disegni.js`. `regalo` va bene per tutto |

L'ordine nel file è l'ordine sul sito: i primi sei sono quelli che si vedono subito nella home. Per aggiungere un prodotto copia un blocco intero, da `{` a `},`.

## Testi, colori e contatti: `dati/sito.json`

Titolare, contatti (`email` per i visitatori, `emailPrivacy` per privacy e cookie), Google Analytics, titoli e descrizioni delle pagine. Per ogni occasione, `domanda` decide cosa chiede la pagina: `"budget"` oppure un elenco di persone, come `["lei", "lui"]`. Ogni occasione ha anche i suoi colori: `carta` è lo sfondo, `nastro` e `nastroScuro` il fiocco.

Se cambi privacy o cookie (in `sorgenti/testi/`), aggiorna `informativaAggiornata` e `versioneConsenso`: il banner ricomparirà a tutti.

## Cartelle

- `dati/`: prodotti, testi e colori
- `sorgenti/`: stile, JavaScript, disegni e testi delle pagine informative
- `statici/`: icone, carattere e immagine per i social, copiati così come sono
- `strumenti/genera.mjs`: crea il sito nella cartella `dist`, che non va salvata su GitHub

Per provarlo sul computer (serve Node 20 o successivo):

```bash
node strumenti/genera.mjs && npx serve dist
```
