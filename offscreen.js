// 🎥 Hi! I'm the recorder. I work out of sight, mixing your voice with everyone
// else's and recording it together with the meeting video.

let recorder, context, streams = [], chunks = [], lastUrl, micGain;

async function start(streamId, muted) {
  if (recorder?.state === 'recording') throw new Error('Already recording');
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  chunks = [];
  try {
    const source = { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } };
    const tab = await navigator.mediaDevices.getUserMedia({ audio: source, video: source });
    streams.push(tab);
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    streams.push(mic);

    context = new AudioContext();
    await context.resume();
    const mix = context.createMediaStreamDestination();
    const others = context.createMediaStreamSource(tab);
    others.connect(mix);
    others.connect(context.destination); // capturing a tab mutes it, so play it back
    micGain = context.createGain();
    micGain.gain.value = muted ? 0 : 1;
    context.createMediaStreamSource(mic).connect(micGain).connect(mix);

    const output = new MediaStream([...tab.getVideoTracks(), ...mix.stream.getAudioTracks()]);
    recorder = new MediaRecorder(output, { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 1_500_000 });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start(1000);
  } catch (error) {
    cleanup();
    throw error;
  }
}

function cleanup() {
  streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
  streams = [];
  context?.close();
  context = null;
  micGain = null;
}

async function stop() {
  if (!recorder) return null;
  if (recorder.state !== 'inactive') {
    await new Promise((resolve) => { recorder.onstop = resolve; recorder.stop(); });
  }
  cleanup();
  recorder = null;
  lastUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
  chunks = [];
  return lastUrl;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.to !== 'offscreen') return;
  if (message.type === 'mic') {
    if (micGain) micGain.gain.value = message.muted ? 0 : 1;
    return;
  }
  const job = message.type === 'start' ? start(message.streamId, message.muted) : stop();
  job.then((url) => reply({ ok: true, url }), (error) => reply({ ok: false, error: error.message }));
  return true;
});
