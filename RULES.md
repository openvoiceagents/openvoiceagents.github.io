# Voice Agent Cards: the rulebook

Version 0.1, draft. This replaces every earlier note and discussion.

> Turn your voice agent into a card.

## What a card is

**One prompt, one brain, one voice, minted as one identity.**

| Part | Role | If it changes |
|---|---|---|
| Prompt, including any agent logic | DNA | A child |
| Brain (LLM) or voice (TTS) | Expression | A sibling |
| Speech-to-text | Recorded on the card | Same card |
| Framework (Dograh, LiveKit, Pipecat) | Not part of the card. A "Tested on" note can be added beside it at any time | Same card |
| Name and line | How people remember it | Same card |

For a speech-to-speech model, the brain and voice are the same model.

## Limits

| Field | Most characters |
|---|---|
| Name | 24 |
| Line of attitude | 60 |
| Brain, voice, speech-to-text | 32 each |
| Prompt | **46,368** |

A card over any limit is not valid. Spaces count. Some emoji count as more than one. Invisible characters are removed from labels.

### Why 46,368

It is a Fibonacci number, the 24th. Each number in the sequence is born from the two before it:

1, 1, 2, 3, 5, 8, 13 ... 17,711, 28,657, **46,368**

Every number carries its ancestors, as every card carries its family.

## Family rules

1. **Sibling:** the same DNA with a different brain or voice. Same generation.
2. **Child:** at least one changed sentence and at least 20 changed words. Case, spacing, punctuation and word order do not count. One generation later.
3. **Smaller edits** are versions of the same card, not new cards.
4. **Same DNA, brain and voice** is the same card. It cannot be minted twice.
5. **No related DNA in the ecosystem** starts a new family.
6. Lineage is permanent. A retired brain or voice makes a card **Legacy**; its family continues.

20 is a starting number, to be tuned with real cards.

## Genesis

**12 industries. 12 languages. 144 real voice jobs.**

144 is the 12th Fibonacci number and equals 12 x 12.

- **Languages:** Hindi, English, Korean, Mandarin, Spanish, Arabic, French, Portuguese, Russian, Indonesian, German, Japanese.
- **Industries:** healthcare, banking, insurance, property, education, hospitality, travel, retail, home services, logistics, hiring, public services.
- **Every card does a job someone is needed for on the phone today.** No characters for entertainment.
- All 144 jobs are different and none is a translation, so each starts its own family.
- **No job type belongs to one gender:** every industry has six women and six men, except travel, which has five women, six men and Robin, who is non-binary.
- **Every prompt is a full working one,** about 15,000 to 21,000 characters: hard rules, how to speak, what to do on a mishearing, the dangers of that job, the call stage by stage, objections, awkward situations and early exits.
- **Built for prompt caching:** everything above `# VARIABLES` is the same on every call and names blanks in {single braces}. The real `{{variables}}` sit only at the end, with what is fixed for a business first and what changes on every call last, under `### This call`.
- **Variables:** each job has its own. All 143 include `{{calling_hours}}`, `{{current_datetime}}` and `{{prev_call_context}}`. Real customer data goes in at call time, never on the card.
- **They say they are AI:** every agent says so when asked. French, German and Spanish agents also say it in their first words, because the [EU AI Act, Article 50](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act) has asked for that since 2 August 2026. Anyone using another card in the EU should add it to the opening.
- **Emergency and help numbers** were checked against official or public sources in December 2026. Check them again before real use.
- **Robin is the exception.** Robin was the first card ever minted, before this layout, and minted is minted. Robin keeps the first prompt, flaws included. Anyone can improve it with a child.
- **Names say who and what:** a first name, then the job, such as "Priya, Clinic Reception".
- **Brains, chosen December 2026,** 48 cards each. No single company runs them all, and two are open, so anyone can host them:
  - `claude-haiku-5-5`, low effort: every healthcare, banking and insurance card, other jobs where a wrong word could hurt someone, and Robin. It is quick, cheap and among the most consistent small models in published phone-agent tests. Larger models make fewer factual mistakes but cost several times more.
  - `gemma-4-31b-it`, thinking off: everyday jobs, four per language. Open weights, Apache 2.0.
  - `deepseek-v4.1-flash-1214`, thinking off: everyday jobs. [Open weights](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214), MIT. DeepSeek's own service calls it `deepseek-flash` and moves that name to newer versions, so check which one you get. Check where your host processes calls too.
- **Voices,** 48 cards each: ElevenLabs v4 Turbo, Cartesia Sonic 3.6 and Google Chirp 3 HD. [genesis/voices.md](genesis/voices.md) has the ID of each one.
  - A voice is used once per language. ElevenLabs and Google voices return in other languages.
  - From ElevenLabs, only Infinity voices, which it says will stay. Its older default voices expire on 31 December 2026.
  - Robin uses Cartesia's Eden, a voice Cartesia labels gender neutral.
- **Sources:** [MTVA-Bench](https://github.com/smallest-inc/mtva-bench), [aiewf-eval](https://github.com/kwindla/aiewf-eval), [CALLM](https://getbluejay.ai/blog/introducing-callm-the-conversational-ai-llm-bench), [Speko](https://speko.ai/benchmarks/llm), [Hamming](https://hamming.ai/blog/voice-agent-llm-benchmark-live-calls), [Dograh](https://www.dograh.com/hub/blogs/gpt-vs-claude-vs-gemini-phone-agents), [Eleven v4](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/eleven-v4), [Sonic](https://www.cartesia.ai/learn/cartesia-sonic), [Chirp 3 HD](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd).
- Easy-to-read copies of the prompts are in `genesis/prompts/`. All 144 cards are minted, so these files never change. To improve a card, mint a child.

## Levels

- Levels cannot be bought.
- A child is proven when a third person builds on it. Until then it does not count.
- Each level needs ten times more proven descendants than the last: 1, 10, 100 and so on.
- Siblings never raise a level.
- Traits are descriptions only. They never affect level or rank.

## How a card looks

Everything is generated from fingerprints. No card needs a designer, and no image needs to be stored.

| You see | It means |
|---|---|
| Halo of 32 marks | The family. Identical on every descendant |
| Core shape | The DNA: 70% family, 30% its own |
| Dashed shadow | The direct parent's shape |
| Colour | Type of voice: deep, soft, bright or neutral. One colour each |
| Gold, white and violet blended | A gender-neutral voice. Robin is the only Genesis card with it |
| Speed | The brain |
| Gold marks on the halo | Level |
| Outer circle with a roaming ball | Genesis. Only on cards uploaded by the founders |

Looks show who seems related. The fingerprint proves it. Siblings may look alike: the fingerprint is what makes each one unique.

**The design is locked as version 1.** Each minted card signs the version it was made with, so it keeps its look for good. A new design gets a new version and applies only to cards minted after it.

### The back

The front is the agent's face. The back is its proof, and it stays still.

- **Frame of 256 marks:** the full fingerprint. Long is 1, short is 0. No two cards should ever match.
- **QR block:** the whole card, not just a link. A short prompt needs one code. A full one, like most Genesis cards, needs a 2 by 2 block, and the longest a 3 by 3 or 4 by 4. Take one sharp photo.
- **No card depends on one website.** A copy that is online puts its own scan page address in front of the card, so a normal phone camera can open it. A copy with no `https` address leaves it out. Any copy's scan page reads both kinds, even if the site that made the code is gone.
- **Scanning with no internet** works on any device that has opened the scan page once before, or from the reader file anyone can download there.
- **The address in a code proves nothing.** A dishonest copy could send a camera to a fake page. To check a card, scan it with a copy or reader file you trust.
- After a scan, the fingerprint proves the prompt, brain and voice. The name, family and minter are proven only if the card is known on that device: on its list, or opened there from a card file.

**QR version 1 is locked**, along with the shared wording it relies on (`core/wording.js`). Codes already printed must always open.

## Minting

- Users pay for their own testing and keep their own API keys. Keys never reach us and never go on a card.
- A creator tries the card in a real conversation before minting.
- The creator can attach a short clip from that conversation, so visitors can hear the card for free.
- **Minter names** have 3 to 24 letters or numbers, A to Z only, and start with a letter. No spaces. That stops look-alike letters from other alphabets.
- **The name amitB, in any mix of capitals, belongs to the founder's key.** A card with that name signed by any other key is not valid.
- Any other name can be used by more than one person. **The signing key proves who someone is, not the name.**
- Cards say **"First minted by"**, not "Created by", unless authorship is confirmed.

## Proof

- **Signature:** ML-DSA-65, a post-quantum standard. It covers the whole card, its family and the minter's name.
- **Time:** a hash of the signed card is anchored to Bitcoin through OpenTimestamps, free for us and for minters.
- **Card file:** the signed record, with every ancestor inside. It can be checked and evolved on any copy, with no list.
- **List:** optional, for finding cards. Anyone can copy it, check it or keep their own. Each card joins a list once. A close copy must join the family it came from: a card that keeps 90% or more of another card's words can't start a new family.
- **Later:** shared hourly batches, once volume outgrows the free route. Earlier proofs stay valid.

**No one owns the list.** Anyone can copy the project and keep their own list, and any two lists can share cards. Every copy runs the same checks. If two people mint the same card, the earliest Bitcoin time decides who was first.

This proves when a card existed and who signed it. It does not prove who wrote the prompt.

## What is not allowed

- Passing off a real person as genuine without their consent. Labelled parody is fine.
- API keys, client data or personal data in a prompt.

Nothing can erase a fingerprint, but any site can choose not to show a card.

## Not in the first version

Trading, tokens, Ethereum, mobile apps and community voting.

## Still open

1. How to verify accounts, so fake ones cannot raise levels.
2. How to recover a lost signing key.
3. Live test calls for every Genesis card with its chosen brain and voice.
