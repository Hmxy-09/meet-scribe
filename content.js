// Reads participant names and live captions from the Google Meet page.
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

  const save = () => chrome.storage.local.set({ session });

  function tick() {
    readParticipants();
    readCaptions();
    save();
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'scribe-start') {
      clearInterval(timer);
      session = { participants: {}, captions: [] };
      blocks = new WeakMap();
      tick();
      timer = setInterval(tick, 700);
      reply({ ok: true });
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
