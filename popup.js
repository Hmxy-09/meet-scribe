// 🔘 Hi! I make the Start and Stop button work in the little window that opens
// when you click the Meet Scribe icon.

const button = document.getElementById('toggle');
const status = document.getElementById('status');

async function init() {
  const { recording } = await chrome.storage.local.get('recording');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const onMeet = !!tab?.url?.startsWith('https://meet.google.com/');

  if (recording) {
    button.textContent = 'Stop and save';
    button.className = 'stop';
    button.disabled = false;
    status.textContent = 'Recording. Keep captions (CC) on for the transcript.';
    const { session } = await chrome.storage.local.get('session');
    if (session?.micUnknown) {
      status.textContent = "Recording, but Meet's mute button can't be read, so your mic is NOT being recorded.";
    }
    button.onclick = async () => {
      button.disabled = true;
      status.textContent = 'Saving to Downloads…';
      await chrome.runtime.sendMessage({ to: 'background', type: 'stop' });
      window.close();
    };
    return;
  }

  if (!onMeet) {
    status.textContent = 'Open your Google Meet tab, then click this icon again.';
    return;
  }

  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    // The offscreen recorder cannot show a permission prompt, so ask here first.
    const mic = await navigator.permissions.query({ name: 'microphone' });
    if (mic.state !== 'granted') {
      await chrome.tabs.create({ url: 'mic.html' });
      return;
    }
    try {
      const result = await chrome.runtime.sendMessage({ to: 'background', type: 'start', tabId: tab.id });
      if (!result?.ok) throw new Error(result?.error || 'Could not start');
      window.close();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  };
}
init();
