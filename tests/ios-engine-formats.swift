// The iOS player's sound engine through changes of file format (the ios branch;
// NativeAudioPlugin.swift, "connect"). Runs on a Mac: the old wiring (the EQ
// reconnected with each format) throws at the first change, as on kr37's iPad
// (16 Dec 2026); the new one (a mixer node takes the format) plays them all.
//   ffmpeg … a.mp3 (44.1 kHz stereo), b.wav (48 kHz mono), c.m4a (22.05 kHz stereo); then
//   swiftc -o eng ios-engine-formats.swift && ./eng && ./eng new
import AVFoundation
// Old wiring (node -> eq -> mixer, both reconnected per format) vs new (node -> conv mixer -> eq -> mixer, eq fixed).
let useNew = CommandLine.arguments.count > 1 && CommandLine.arguments[1] == "new"
let engine = AVAudioEngine(), node = AVAudioPlayerNode(), eq = AVAudioUnitEQ(numberOfBands: 0), conv = AVAudioMixerNode()
engine.attach(node); engine.attach(eq); engine.attach(conv)
engine.mainMixerNode.outputVolume = 0.05
var format: AVAudioFormat?
let out = AVAudioFormat(standardFormatWithSampleRate: engine.outputNode.outputFormat(forBus: 0).sampleRate > 0 ? engine.outputNode.outputFormat(forBus: 0).sampleRate : 48000, channels: 2)!
if useNew {
  engine.connect(conv, to: eq, format: out); engine.connect(eq, to: engine.mainMixerNode, format: out)
  engine.connect(node, to: conv, format: AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!)
} else {
  let f = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
  engine.connect(node, to: eq, format: f); engine.connect(eq, to: engine.mainMixerNode, format: f); format = f
}
func connect(_ f: AVAudioFormat) {
  if let o = format, o.sampleRate == f.sampleRate, o.channelCount == f.channelCount { return }
  if useNew { engine.disconnectNodeOutput(node); engine.connect(node, to: conv, format: f) }
  else { engine.disconnectNodeOutput(node); engine.disconnectNodeOutput(eq); engine.connect(node, to: eq, format: f); engine.connect(eq, to: engine.mainMixerNode, format: f) }
  format = f
}
try! engine.start()
for name in ["a.mp3", "b.wav", "c.m4a", "a.mp3", "b.wav"] {
  let file = try! AVAudioFile(forReading: URL(fileURLWithPath: name))
  node.stop()
  connect(file.processingFormat)
  eq.globalGain = 12
  let done = DispatchSemaphore(value: 0)
  node.scheduleSegment(file, startingFrame: 0, frameCount: AVAudioFrameCount(file.length), at: nil, completionCallbackType: .dataPlayedBack) { _ in done.signal() }
  node.play()
  _ = done.wait(timeout: .now() + 5)
  print("played \(name) \(file.processingFormat.sampleRate) Hz \(file.processingFormat.channelCount) ch, engine running: \(engine.isRunning)")
}
print("DONE without a crash")
