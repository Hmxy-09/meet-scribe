// 🎤 Hi! I ask Chrome for permission to use your microphone, then tell you
// whether it worked.

const status = document.getElementById('status');
navigator.mediaDevices.getUserMedia({ audio: true }).then(
  (stream) => {
    stream.getTracks().forEach((t) => t.stop());
    status.textContent = 'Done. Close this tab, go back to your meeting and press Start recording.';
  },
  () => {
    status.textContent = 'The microphone was blocked. Click the icon at the right of the address bar, allow it, then reload this page.';
  }
);
