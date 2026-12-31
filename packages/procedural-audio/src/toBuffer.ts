/** `channels` as a buffer of `context`. */
export default function toBuffer(context: BaseAudioContext, channels: ReadonlyArray<Float32Array>, sampleRate: number) {
  const buffer = context.createBuffer(channels.length, channels[0].length, sampleRate)
  for (const [index, channel] of channels.entries()) {
    buffer.getChannelData(index).set(channel)
  }
  return buffer
}
