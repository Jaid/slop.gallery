import {clamp} from 'math'

/** base64-encoded 16-bit PCM for listening to offline renders */
export default function wav(buffer: AudioBuffer) {
  const {numberOfChannels: channels, length: frames, sampleRate: rate} = buffer
  const encoded = new Uint8Array(44 + frames * channels * 2)
  const bytes = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength)
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) {
      bytes.setUint8(offset + index, value.codePointAt(index)!)
    }
  }
  text(0, 'RIFF')
  bytes.setUint32(4, 36 + frames * channels * 2, true)
  text(8, 'WAVEfmt ')
  bytes.setUint32(16, 16, true)
  bytes.setUint16(20, 1, true)
  bytes.setUint16(22, channels, true)
  bytes.setUint32(24, rate, true)
  bytes.setUint32(28, rate * channels * 2, true)
  bytes.setUint16(32, channels * 2, true)
  bytes.setUint16(34, 16, true)
  text(36, 'data')
  bytes.setUint32(40, frames * channels * 2, true)
  const data = Array.from({length: channels}, (_, channel) => buffer.getChannelData(channel))
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      bytes.setInt16(44 + (frame * channels + channel) * 2, clamp(data[channel][frame], -1, 1) * 32_767, true)
    }
  }
  return encoded.toBase64()
}
