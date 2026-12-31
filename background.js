// 👋 Hi! I'm the coordinator. When you press Start or Stop, I get the other files
// working together: I start the recording and save the video and transcript
// to your Downloads folder.

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Record the meeting tab and microphone'
  });
}

const toTab = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => null);

async function start({ tabId }) {
  // Make sure the page script is listening before anything is recorded.
  const page = await toTab(tabId, { type: 'scribe-start' });
  if (!page) {
    throw new Error('Reload the Meet tab, then try again.');
  }
  await ensureOffscreen();
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  const result = await chrome.runtime.sendMessage({ to: 'offscreen', type: 'start', streamId, muted: page.muted });
  if (!result?.ok) {
    await toTab(tabId, { type: 'scribe-stop' });
    throw new Error(result?.error || 'Recorder failed to start');
  }
  await chrome.storage.local.set({ recording: true, tabId, startedAt: Date.now() });
  await chrome.action.setBadgeBackgroundColor({ color: '#d93025' });
  await chrome.action.setBadgeText({ text: 'REC' });
}

function stamp(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

function report(session, startedAt) {
  const time = (t) => new Date(t).toLocaleTimeString();
  const lines = [`Meeting on ${new Date(startedAt).toLocaleString()}`, '', 'PARTICIPANTS'];
  const people = Object.entries(session?.participants || {});
  lines.push(...(people.length ? people.map(([name, t]) => `- ${name} (first seen ${time(t)})`) : ['(none detected)']));
  lines.push('', 'TRANSCRIPT');
  const captions = session?.captions || [];
  lines.push(...(captions.length
    ? captions.map((c) => `[${time(c.time)}] ${c.name}: ${c.text}`)
    : ['(no captions captured. Turn on captions (CC) in Meet while recording.)']));
  return lines.join('\n');
}

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  try {
    const { recording, tabId, startedAt } = await chrome.storage.local.get(['recording', 'tabId', 'startedAt']);
    if (!recording) return;
    await toTab(tabId, { type: 'scribe-stop' });
    const { session } = await chrome.storage.local.get('session');
    // Number each recording so a new one never has the same name as an old one.
    const { count = 0 } = await chrome.storage.local.get('count');
    await chrome.storage.local.set({ count: count + 1 });
    const name = `${count + 1} - ${stamp(startedAt)}`;
    const base = `MeetScribe/${name}`;

    await chrome.downloads.download({
      url: 'data:text/plain;charset=utf-8,' + encodeURIComponent(report(session, startedAt)),
      filename: `${base}/transcript ${name}.txt`
    });

    if (await chrome.offscreen.hasDocument()) {
      const video = await chrome.runtime.sendMessage({ to: 'offscreen', type: 'stop' });
      if (video?.url) await chrome.downloads.download({ url: video.url, filename: `${base}/recording ${name}.webm` });
    }
  } finally {
    await chrome.storage.local.set({ recording: false });
    await chrome.action.setBadgeText({ text: '' });
    stopping = false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.to !== 'background') return;
  const job = message.type === 'start' ? start(message) : stop();
  job.then(() => reply({ ok: true }), (error) => reply({ ok: false, error: error.message }));
  return true;
});

// Save automatically if the meeting tab is closed.
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await chrome.storage.local.get(['recording', 'tabId']);
  if (state.recording && state.tabId === tabId) stop();
});
