# Security

## Report a problem

Please report it privately with **Report a vulnerability** on the repo's Security tab, if it is there. If not, open an issue that asks for a private contact, without the details.

The most serious problems are a faked signature, fingerprint or Bitcoin time, a card or QR code that runs code, and anything that exposes a signing key.

## What protects you

- **Every card is treated as a stranger's file.** Its shape and size are checked first, then its signature and family.
- **The Make and Scan pages run only their own code** and can contact only the time stamp servers and Bitcoin explorers. The offline reader can contact nothing.
- **The other pages also load Microsoft Clarity,** which records visits, clicks and scrolling without cookies. The boxes for your Vapi key, your details and the prompt are hidden from its recordings. It runs only on openvoiceagents.github.io, never on a copy. Its script still shares a page with those boxes, and an address with any signing key saved in this browser, so you are trusting Microsoft with them. To avoid that, use your own copy.
- **Your signing key stays in your browser or your home folder.** It is never sent anywhere.
- **Prompts with hidden characters are refused,** so nobody can hide orders in one.

## What to watch for

- **A valid signature proves who minted a card. It does not prove that the prompt is good or safe.** Read a prompt before you use it, and never give it more access than it needs.
- **A name proves little.** Compare the full signing key on the card's page.
- **Use a copy you trust.** Someone could publish a changed copy that lies about its checks or steals keys.
- **Keep your key file private, with a backup.** On a shared computer, use **Remove key from this browser** after minting.

## If you publish a copy

- **Give it a web address of its own.** Every project at `yourname.github.io` shares one storage, so a flaw in any of them could expose signing keys saved by this one.
- **Add cards only with `node list.js add`.** Never accept changes to `minted/`, `data/` or `vendor/` from other people.
- **Read a pull request before you run it.** Its tests are code too.
- **Turn on** two-factor sign-in, branch protection for `main`, required tests, and private vulnerability reporting.
