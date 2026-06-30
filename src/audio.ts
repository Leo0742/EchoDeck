export function resampleToInt16(input: Float32Array, inputRate: number, outputRate: number) {
  if (outputRate > inputRate) throw new Error(`Cannot upsample ${inputRate} Hz audio to ${outputRate} Hz`)
  const ratio = inputRate / outputRate
  const outputLength = Math.max(1, Math.round(input.length / ratio))
  const output = new Int16Array(outputLength)

  for (let index = 0; index < outputLength; index += 1) {
    const start = Math.floor(index * ratio)
    const end = Math.min(input.length, Math.floor((index + 1) * ratio))
    let total = 0
    let count = 0
    for (let source = start; source < end; source += 1) {
      total += input[source]
      count += 1
    }
    const sample = Math.max(-1, Math.min(1, count ? total / count : input[start] ?? 0))
    output[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
  }

  return output.buffer
}

export function resolveWorkletUrl(pageUrl: string) {
  return new URL('./pcm-worklet.js', pageUrl).href
}

export class MicrophoneCapture {
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private node: AudioWorkletNode | null = null
  private sink: GainNode | null = null

  async start(outputRate: number, onChunk: (pcm: ArrayBuffer) => void) {
    if (this.context) return
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: false
    })

    this.context = new AudioContext({ latencyHint: 'interactive' })
    await this.context.audioWorklet.addModule(resolveWorkletUrl(window.location.href))
    this.source = this.context.createMediaStreamSource(this.stream)
    this.node = new AudioWorkletNode(this.context, 'pcm-capture-processor')
    this.sink = this.context.createGain()
    this.sink.gain.value = 0
    this.node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      onChunk(resampleToInt16(data, this.context!.sampleRate, outputRate))
    }
    this.source.connect(this.node)
    this.node.connect(this.sink)
    this.sink.connect(this.context.destination)
  }

  async stop() {
    this.node?.disconnect()
    this.source?.disconnect()
    this.sink?.disconnect()
    this.stream?.getTracks().forEach((track) => track.stop())
    await this.context?.close()
    this.stream = null
    this.context = null
    this.source = null
    this.node = null
    this.sink = null
  }
}
