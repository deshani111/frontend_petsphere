export function hasExpectedFileSignature(fileType, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;

  if (fileType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (fileType === "image/png") {
    return buffer.length >= 8
      && buffer[0] === 0x89
      && buffer.subarray(1, 4).toString("ascii") === "PNG"
      && buffer[4] === 0x0d
      && buffer[5] === 0x0a
      && buffer[6] === 0x1a
      && buffer[7] === 0x0a;
  }

  if (fileType === "image/webp") {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString("ascii") === "RIFF"
      && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }

  if (fileType === "image/bmp") {
    return buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d;
  }

  if (fileType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  return false;
}
