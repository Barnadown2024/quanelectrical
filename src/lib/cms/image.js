import { PhotonImage } from "@cf-wasm/photon";
function dimensions(b) {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (
    b.length >= 24 &&
    b[0] === 137 &&
    b[1] === 80 &&
    b[2] === 78 &&
    b[3] === 71
  )
    return [view.getUint32(16), view.getUint32(20)];
  if (b[0] === 255 && b[1] === 216) {
    let p = 2;
    while (p + 4 < b.length) {
      if (b[p] !== 255) break;
      const marker = b[p + 1];
      p += 2;
      if (marker === 217 || marker === 218) break;
      if (marker === 216 || marker === 1) continue;
      const length = view.getUint16(p);
      if (length < 2 || p + length > b.length) break;
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(marker) &&
        length >= 7
      )
        return [view.getUint16(p + 5), view.getUint16(p + 3)];
      p += length;
    }
  }
  const ascii = new TextDecoder("ascii");
  if (
    b.length >= 30 &&
    ascii.decode(b.slice(0, 4)) === "RIFF" &&
    ascii.decode(b.slice(8, 12)) === "WEBP"
  ) {
    const kind = ascii.decode(b.slice(12, 16));
    if (kind === "VP8X" && !(b[20] & 2))
      return [
        1 + b[24] + (b[25] << 8) + (b[26] << 16),
        1 + b[27] + (b[28] << 8) + (b[29] << 16),
      ];
    if (kind === "VP8 " && b[23] === 157 && b[24] === 1 && b[25] === 42)
      return [
        view.getUint16(26, true) & 16383,
        view.getUint16(28, true) & 16383,
      ];
    if (kind === "VP8L" && b[20] === 47)
      return [
        1 + ((b[21] | (b[22] << 8)) & 16383),
        1 + (((b[22] >> 6) | (b[23] << 2) | (b[24] << 10)) & 16383),
      ];
  }
  throw new Error("The image could not be decoded.");
}
export function sanitizeImage(bytes) {
  const [width, height] = dimensions(bytes);
  if (
    !width ||
    !height ||
    width > 1920 ||
    height > 1920 ||
    width * height > 3686400
  )
    throw new Error("Resize this photograph to 1920 pixels or less.");
  let image;
  try {
    image = PhotonImage.new_from_byteslice(bytes);
    if (image.get_width() !== width || image.get_height() !== height)
      throw new Error("Invalid image dimensions.");
    const output = image.get_bytes_jpeg(85);
    if (output.length > 3000000)
      throw new Error("The processed image is too large.");
    return output;
  } catch {
    throw new Error("The photograph is invalid or could not be processed.");
  } finally {
    image?.free();
  }
}
