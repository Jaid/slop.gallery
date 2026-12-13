/** Whether the picture is an `ImageBitmap`, which runtimes without images, like Bun, have none of. */
export default function isImageBitmap(picture: unknown): picture is ImageBitmap {
  return typeof ImageBitmap === 'function' && picture instanceof ImageBitmap
}
