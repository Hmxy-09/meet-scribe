// 👀 Hi! I watch the Google Meet page. I note who is in the meeting, collect the
// live captions for the transcript, and notice when you mute your microphone.

// Google changes Meet's page often: if names or captions stop appearing, fix the selectors here.
(() => {
  let timer = null;
  let session = null;
  let blocks = new WeakMap();

  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  function addPerson(name) {
    name = clean(name).replace(/\s*\((You|Presentation)\)$/i, '');
    if (!name || name === 'You' || name.length > 60) return;
    if (!(name in session.participants)) session.participants[name] = Date.now();
  }

  function readParticipants() {
    document.querySelectorAll('[data-participant-id]').forEach((tile) => {
      const label = tile.querySelector('.notranslate');
      if (label) addPerson(label.textContent);
    });
    document.querySelectorAll('[role="list"][aria-label="Participants"] [role="listitem"]').forEach((item) => {
      addPerson(item.getAttribute('aria-label'));
    });
    document.querySelectorAll('[data-self-name]').forEach((el) => addPerson(el.getAttribute('data-self-name')));
  }

  function readCaptions() {
    const region = document.querySelector('[role="region"][aria-label*="aption" i]');
    if (!region) return;
    // Each speaker block has an avatar image, then the name, then the spoken text.
    const found = new Set();
    region.querySelectorAll('img').forEach((img) => {
      let node = img.parentElement;
      while (node && node !== region && node.innerText.trim().split('\n').length < 2) node = node.parentElement;
      if (node && node !== region) found.add(node);
    });
    found.forEach((node) => {
      const [rawName, ...rest] = node.innerText.trim().split('\n');
      const name = clean(rawName);
      const text = clean(rest.join(' '));
      if (!name || !text) return;
      let entry = blocks.get(node);
      // Meet rewrites a block as it hears more. A much shorter text means a new sentence.
      if (!entry || entry.name !== name || text.length < entry.text.length * 0.6) {
        entry = { name, text, time: Date.now() };
        session.captions.push(entry);
        blocks.set(node, entry);
      } else {
        entry.text = text;
      }
      if (name !== 'You') addPerson(name);
    });
  }

  // Meet marks its microphone button with data-is-muted. Ctrl/Cmd+D is its shortcut in every language.
  function micMuted() {
    const buttons = [...document.querySelectorAll('[data-is-muted]')];
    const mic = buttons.find((b) => /microphone|\+\s*d\)/i.test(b.getAttribute('aria-label') || ''));
    return mic ? mic.getAttribute('data-is-muted') === 'true' : null;
  }

  // If the button cannot be read, leave the mic out: better than recording something private.
  function syncMic() {
    const muted = micMuted();
    session.micUnknown = muted === null;
    chrome.runtime.sendMessage({ to: 'offscreen', type: 'mic', muted: muted !== false }).catch(() => {});
    return muted !== false;
  }

  // React to the mute button at once, without waiting for the next tick.
  new MutationObserver(() => timer && syncMic())
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-is-muted'] });

  const save = () => chrome.storage.local.set({ session });

  function tick() {
    readParticipants();
    readCaptions();
    syncMic();
    save();
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'scribe-start') {
      clearInterval(timer);
      session = { participants: {}, captions: [] };
      blocks = new WeakMap();
      tick();
      timer = setInterval(tick, 700);
      reply({ ok: true, muted: syncMic() });
    } else if (message.type === 'scribe-stop') {
      clearInterval(timer);
      timer = null;
      if (!session) return reply({ ok: true });
      readParticipants();
      readCaptions();
      save().then(() => reply({ ok: true }));
      return true;
    }
  });
})();
