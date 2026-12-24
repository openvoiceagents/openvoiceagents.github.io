# Guide

The details behind Voice Agent Cards. New here? Start with [README.md](README.md).

A card is one prompt (the agent's script), one brain (the AI model, or LLM) and one voice (TTS), signed as one. **Minting** means signing a card and stamping its date.

## Make a card

Run `node cli.js open` and open the address it prints. Opening the pages by double-click won't load the cards.

1. Press **Make your card** and paste your prompt, or open any card and press **Evolve this card**.
2. Press **Mint this card** and add the name people will see.
3. Download the card file and send it to anyone. They can open it on any copy of this site, under **Minted**.

The first time, you also get a key file. **Keep it private and safe.** It proves the card is yours, and nobody can replace it.

## How it works

- **Families:** the same prompt with a new brain or voice is a sibling. A changed prompt is a child, the next generation. Relatives look alike, because each card's look is drawn from its prompt.
- **Signature:** cards are signed with ML-DSA-65, a post-quantum signature.
- **Date:** a hash of the card is stamped in Bitcoin for free, through OpenTimestamps.
- **No list needed:** a card file carries its whole family, so it can be checked and evolved anywhere. Joining a list only helps people find it.
- **The back of a card** has a QR code that holds the whole card, not just a link. The scan page reads it, even with no internet after the first visit. Phones only allow the camera and offline use on an `https` address.
- **No card depends on one website.** Every copy of this project can read every card. **Download the reader** on the scan page saves one file that reads cards even if every site is gone.

## From the command line

    node cli.js list hindi banking         # find cards
    node cli.js prompt en-travel           # print a card's prompt
    node cli.js check their.card.json      # check a card someone sent you
    node cli.js                            # see everything else, including minting

## Run your own copy

No one owns the list. Copy this project, keep your own cards in it, and put it online with any static host. On GitHub, fork it and turn on Pages.

**Give it a web address of its own.** Projects that share one address, such as `yourname.github.io`, also share saved signing keys. [SECURITY.md](SECURITY.md) has the full list. Change `openvoiceagents.github.io` to your address in the HTML files and `robots.txt` too, then run `node list.js build`, so search engines and shared links lead to your copy. **Remove the `google-site-verification` line from `index.html`:** it proves to Google that the site is ours.

    node list.js add my.card.json          # check a card and add it to your list
    node list.js join ../someone-elses     # bring in cards from another copy
    node list.js upgrade                   # a few hours later, collect the Bitcoin proofs
    node list.js check                     # check every card again from scratch
    node list.js build                     # rebuild the small files the pages load, and a page for every card
    node pictures.js                       # draw preview pictures for new cards, then build again
    node list.js tested 28d805 LiveKit     # note that a card was tested on a framework

Every copy runs the same checks: signature, limits, family, duplicates, close copies and secrets. You don't have to trust the copy you got a card from.

Want people to find your card in this copy too? See [CONTRIBUTING.md](CONTRIBUTING.md).

## What it proves

A card proves who signed it and that it existed by a certain time. It does not prove who wrote the prompt, or that the agent is any good.

**What it still relies on:**

- **Minting** needs one of three free OpenTimestamps servers. They only ever see a hash.
- **For the first few hours,** a card's time proof depends on those servers. Once Bitcoin confirms it, check the time and download the file again. From then on, the proof stands on Bitcoin alone.
- **Checking the time** asks one of three public Bitcoin explorers. The proof is a standard `.ots`, so your own Bitcoin node can check it too.
- **Using a card** needs its brain and voice, and those companies can change or retire them. The prompt is always yours to keep.
- **Your browser** keeps the cards you mint or open. Clearing its data removes them, so keep the files.

Only a 32-byte hash leaves your browser when you mint. Never put API keys, client data or personal data in a prompt.

## Inside

| Path | What it is |
|---|---|
| [RULES.md](RULES.md) | The rules |
| [AGENTS.md](AGENTS.md), [llms.txt](llms.txt) | For AI agents: how to work here, and an index of the Genesis cards |
| `core/` | Fingerprints, families, signatures, time stamps and the QR format. Runs in the browser and in Node |
| `pages/` | What each page does, and how a card is drawn |
| `data/` | Small lists the pages load |
| `minted/` | The signed record of every card on this list |
| `genesis/` | The Genesis prompts, easy to read, and their voice IDs |
| `cards/`, `share/` | A page for every card on this list, and the pictures shown when a page is shared |
| `cli.js`, `list.js` | The command-line tool and the list tools |
| `site.js`, `pictures.js` | What makes the card pages and their pictures |
| `scan-worker.js`, `sw.js` | Scanning without freezing the page, and with no internet |
| `vendor/` | Three libraries, copied in: signatures, making QR codes and reading them |

The first 144 cards are called Genesis. All are minted, and everyone can evolve them. Run the tests with `node --test`.
