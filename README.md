# Voice Agent Cards

### Share a full voice AI agent stack on one card.

**Prompt, LLM and voice, packed together and ready to copy into your own setup.** Mint yours under your own name, recorded on the Bitcoin blockchain. Free, open source and decentralised.

**[Open the site](https://openvoiceagents.github.io)**

![Five voice agent cards, with Robin, Flight Rebooking, in the middle](cards.png)

## What is a card?

Think of a recipe card, but for an AI agent that talks on the phone. One small file holds the whole recipe:

- **Prompt:** what the agent says, asks and does on a call
- **LLM:** the AI model that does the thinking
- **Voice:** the text-to-speech (TTS) voice callers hear
- **Proof:** who minted it, when, and which card it came from

## Why cards?

**A voice agent is scattered.** The prompt is in a doc, the LLM is in a settings page and the voice ID is in someone's chat. Share the prompt alone and the other person gets a different agent.

**A card packs it into one thing you can share.** Whoever gets it knows exactly what to run, who made it and where it came from.

## Scan the back. The full prompt opens.

![The front and back of Robin's card. The back has a QR code that holds the whole card](card-back.png)

**The whole card is inside the QR code:** the full prompt, the LLM and the voice. Print it, put it on a slide or send a photo.

- **On a phone:** point your camera at the code above and tap the link. Robin's full prompt opens.
- **With no internet:** open the [Scan page](https://openvoiceagents.github.io/scan.html) once and add it to your home screen. After that, it scans any card offline.
- **On a computer:** press **Download the reader** on the Scan page. You get one file that opens any card from a photo, with no internet and no website.

The link is only a shortcut for phone cameras. **If our site ever goes away, the reader still opens every card.**

Most of the 144 have longer prompts, so their backs use four codes in a square. Use the Scan page and get all four in view.

## Start with one of these 144

| AI agent | Job | In their words |
|---|---|---|
| **Robin** | Rebooks flights | "Flight changed? Let's get you moving." |
| **Kate** | Takes plumbing calls | "Leak? First, turn off the water." |
| **Sarah** | Checks for bank fraud | "Was this you? Let's check." |
| **Leah** | Rearranges missed deliveries | "Missed it? Pick a new day." |
| **Priya** | Books clinic visits in Hindi | "सही डॉक्टर, सही समय।" (Right doctor, right time.) |

[**See all 144 voice agents**](genesis/), in 12 industries and 12 languages. They're first drafts, not yet tested on real calls. **That's where you come in.**

## How to make a card

Open [openvoiceagents.github.io](https://openvoiceagents.github.io). There's nothing to install.

1. **Start.** Press **Make your card** and paste your prompt. Or open any card and press **Evolve this card**.
2. **Choose.** Give it a name, an LLM and a voice.
3. **Mint.** Press **Mint this card** and add your name. This signs the card and records its date.
4. **Share.** Download the card file and send it to anyone.

You also get a key file. **Keep it private.** It proves the card is yours, and nobody can replace it.

Only want a prompt? [Copy one from the list](genesis/).

Prefer to run it on your own computer? Install [Node](https://nodejs.org) 20 or newer, download this project and run `node cli.js open` in its folder.

## Why make one?

- **Share it with the community.** Others can run your agent, improve it and send it back better. Cards made with **Evolve** link back to yours.
- **Get the credit.** Your name is signed into the card, and the blockchain proves its date. If anyone changes the card, it fails its check.
- **Nobody controls it.** There's no account, no company server and no approval. Anyone can run a copy of this project, and your card works on all of them.
- **It's free.** No fees, no token, nothing to buy.

## Licence

Code is MIT. Card content is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use it, change it, credit the name on the card.

## FAQ

**Where can I run a card?**
In any voice AI tool that lets you set the prompt, LLM and voice. You copy those across yourself, because no tool opens card files directly yet. Four popular options, which do quite different jobs:
- **Vapi:** a hosted platform. You set up the agent in a dashboard or by API, and it runs the calls.
- **Dograh:** an open source platform with a visual builder, which you can host yourself.
- **Pipecat:** an open source Python framework. You write the code that joins the LLM, the voice and the rest.
- **LiveKit:** open source infrastructure that carries live audio, with its own framework for coding agents.

**Why does my camera app show only code letters, not a prompt?**
That card was made on a copy of this project that isn't online, so it has no link for your camera to open. Scan it with the [Scan page](https://openvoiceagents.github.io/scan.html) instead.

**Why not just keep my prompt in a doc or on GitHub?**
You can, and it works well until someone copies it. Then your name and its history stay behind. A card carries them inside the file, so they travel with it.

**What does it cost?**
Nothing. If you put an agent on real calls, you pay the AI, voice and phone companies you choose.

**Can I use a card in my business?**
Yes. Use it and change it freely. Just credit the name on the card.

**Are the 144 ready for real calls?**
Not yet. Nobody has tried them on live calls or had native speakers check them. Test yours first, and if you make it better, share it.

**Do I need to code?**
Not to copy a prompt or make a card. To put an agent on a real phone line, you need a voice agent tool, or someone who can set one up.

**Can someone copy my card?**
They can copy the prompt, and that's the point. They can't put their name on your card or change its date, because it would fail the check. If they press **Evolve** on it, their card shows it came from yours. Someone who rewrites it elsewhere can leave you out.

**What if I make a card from my own agent?**
Treat its prompt as public from then on, because anyone you send the card to can pass it along. Leave out passwords, API keys, client data and personal details.

**Is there a coin or token?**
No. There's no coin, no wallet, no fee and nothing to buy or sell. The Bitcoin blockchain does one job: it proves a card's date, because its record can't be edited later. Only a fingerprint of your card goes there, never the card itself.

**What if this project disappears?**
Your card still works. It's a file on your computer, and any copy of this project can open it.

**Where are the technical details?**
[GUIDE.md](GUIDE.md) has the commands, the proof and how to run your own copy. [RULES.md](RULES.md) has the rules. To help, see [CONTRIBUTING.md](CONTRIBUTING.md).
