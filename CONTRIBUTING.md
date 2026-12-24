# Contributing

There are three ways to help: evolve a card, improve the code, or fix a mistake in the docs. By contributing, you agree that your code is shared under MIT and your card content under CC BY 4.0.

## Evolve a card

**You don't need this repo to mint or share a card.** Send its card file to anyone and they can check it and evolve it. Add it here only if you want people to find it in this list.

Evolving a card is still the best way to help. The Genesis prompts have not been tested on live calls or checked by native speakers, so real experience makes them better.

1. Pick a card: `node cli.js list hindi`, or browse the Genesis page.
2. Improve it, then try it in a real conversation.
3. Mint it on the site with **Evolve this card**, or with `node cli.js mint`. A new brain or voice makes a sibling. At least 20 changed words in the prompt make a child.
4. Open a pull request that adds only your card file, in a folder named `new-cards/`. Say what you improved and how you tried it.

A maintainer checks the file and adds it with `node list.js add`. **Please don't change `minted/`, `cards/`, `data/` or `vendor/`.** Pages run the files in `data/`, so changes to them are never accepted from outside.

**Keep your signing key private.** It never belongs in a pull request, an issue or a chat. Nobody can replace it.

**A minted card is public and permanent.** Leave out API keys, client data, personal data, and any real person's voice or name used without their consent.

A Genesis card cannot be edited, even to fix a mistake, because it is signed. Mint a child with the fix instead.

## Improve the code

You need Node 20 or newer. There is nothing to install.

    node cli.js open       # open the site on this computer
    node --test            # run every test
    npm run lint           # look for mistakes in the code (downloads the linter)

- Open an issue before a large change, so nobody's work is wasted.
- Keep it free of dependencies, accounts, tokens and servers, and add no tracking beyond `pages/clarity.js`.
- Design version 1, QR version 1 and the shared wording are locked. Cards already made must always look the same and open.
- If you change a file listed in `sw.js`, update `VERSION` there. The test prints the new value.
- Lint and tests run by themselves on every pull request. A maintainer merges it once both pass.
- Add a test for anything that could break quietly, and run them all before you open a pull request.

[AGENTS.md](AGENTS.md) has more detail on the code. It is written for AI agents and works for people too. If an AI agent helped you, check its work yourself before you send it.

## Report a problem

Open an issue with what you did, what you expected and what happened. For a card, include the first 12 characters of its fingerprint.

Found a security problem? Please report it privately. [SECURITY.md](SECURITY.md) says how.

## Run your own list

You don't need permission. Copy the project, keep your own cards in it and put it online. See [GUIDE.md](GUIDE.md#run-your-own-copy).
