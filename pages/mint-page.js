(() => {
  'use strict';
  const L = VoiceAgentCards, M = CardMint, R = CardRules, B = CardBox, $ = (id) => document.getElementById(id);
  const box = $('mint-box');
  let ready = null, done = null, busy = false;

  const problem = (t) => { $('mint-problem').textContent = t || ''; $('mint-problem').hidden = !t; };
  const step = (t) => { const li = document.createElement('li'); li.textContent = t; $('mint-steps').append(li); };
  function keyNote() {
    $('key-forget').hidden = !B.key();
    $('key-note').textContent = B.key() ? 'Your signing key from this browser will be used.'
      : 'A signing key will be made for you and saved as a file. Keep that file private and safe: it proves the card is yours, and nobody can replace it.';
  }

  async function open() {
    const card = M.clean(CardMaker.read()), parentCard = CardMaker.parent, k = B.key();
    ready = done = null;
    $('mint-steps').replaceChildren(); $('mint-steps').hidden = true; $('mint-ask').hidden = false;
    $('mint-go').hidden = $('key-file').hidden = false; $('mint-file').hidden = true;
    $('ok-public').checked = $('ok-honest').checked = false;
    if (k && !$('minter').value) $('minter').value = k.minter;
    keyNote(); problem('');
    let why = M.cardProblems(card, 'Any').join(' '), parent = null, isNew = !parentCard;
    if (!why && parentCard) {
      const print = await L.cardPrint(parentCard);
      // An untouched Genesis card has itself as its parent here. It has none on the record.
      if (print === await L.cardPrint(card)) isNew = true;
      else if (B.find(print)) try { parent = await B.full(B.find(print)); } catch (e) { why = e.message; }
      else why = `${parentCard.name || 'Its parent'} is not minted, or its card file is not open here. A sibling or child needs a minted parent.`;
    }
    $('mint-what').textContent = `${card.name || 'Unnamed'} will be signed with a post-quantum signature and stamped in Bitcoin. It's free.`;
    problem(why); $('mint-go').disabled = !!why;
    // Fetch the other cards' prompts early: the new card is compared with every one of them.
    if (!why) { ready = { card, parent: isNew ? null : parent }; B.withPrompts().catch(() => {}); }
    box.showModal();
  }

  async function mint() {
    if (busy || !ready) return;
    const minter = L.label($('minter').value);
    if (!minter) return problem('Add the name people will see.');
    if (!$('ok-public').checked || !$('ok-honest').checked) return problem('Tick both boxes to continue.');
    problem(''); busy = true; $('mint-go').disabled = true; $('mint-go').textContent = 'Checking...';
    try {
      const old = B.key(), key = { type: 'voice-agent-card-key', seed: old ? old.seed : M.newSeed(), minter };
      const signed = await M.sign(ready.card, { seed: key.seed, minter, parent: ready.parent });
      const bad = await R.joinProblems(signed, await B.withPrompts());
      if (bad.length) throw new Error(bad.join(' '));
      $('mint-ask').hidden = true; $('mint-steps').hidden = false;
      B.setKey(key);
      if (!old) { B.download('voice-agent-card-key.json', key); step('Signing key made. Its file is in your downloads: keep it private.'); }
      step(`Signed by ${minter}, key ${await M.keyId(signed.key)}.`);
      done = await M.stamp(signed);
      step(`Sent to Bitcoin through ${done.proofs.length} free timestamp servers. Confirmation takes a few hours.`);
      const send = 'Download the card file and keep it safe. Send it to anyone: they can open it on any copy of this site and evolve it. No list needed.';
      // The card is minted by now, so a full browser must not stand between people and their file.
      try { B.keep(done); step(`Saved in this browser. ${send}`); } catch (e) { step(`Minted, but not saved here. ${e.message} ${send}`); }
      $('mint-go').hidden = $('key-file').hidden = true; $('mint-file').hidden = false;
      await CardMaker.update();
    } catch (e) { problem(e.message); $('mint-ask').hidden = false; $('mint-go').disabled = false; keyNote(); }
    $('mint-go').textContent = 'Sign and mint'; busy = false;
  }

  $('mint').onclick = open;
  $('mint-form').onsubmit = (e) => { e.preventDefault(); mint(); };
  $('mint-close').onclick = () => box.close();
  $('mint-file').onclick = () => B.share(done).catch((e) => problem(e.message));
  $('key-forget').onclick = () => {
    if (!confirm('Remove the signing key from this browser? You need its file to mint as the same person again.')) return;
    B.forgetKey(); keyNote();
  };
  $('key-file').onclick = () => $('key-pick').click();
  $('key-pick').onchange = async (e) => {
    const [f] = e.target.files; e.target.value = '';
    if (!f) return;
    try {
      const k = await B.parseKey(await f.text());
      if (B.key() && B.key().seed !== k.seed && !confirm('Replace the signing key in this browser? Make sure you have its file first.')) return;
      B.setKey(k); $('minter').value = k.minter; keyNote(); problem('');
    } catch { problem('That is not a Voice Agent Card key file.'); }
  };
})();
