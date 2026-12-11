import { BadRequestException } from "@nestjs/common";

export interface ParsedImageData {
  data: Buffer;
  mimeType: string;
}

function matchesImageSignature(data: Buffer, mimeType: string): boolean {
  if (mimeType === "image/png") {
    return data.length >= 8 && data.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  }

  if (mimeType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }

  if (mimeType === "image/webp") {
    return (
      data.length >= 12 &&
      data.toString("ascii", 0, 4) === "RIFF" &&
      data.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

export function parseImageDataUrl(value: string): ParsedImageData {
  const match =
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      value,
    );

  if (!match) {
    throw new BadRequestException(
      "Изображение должно быть в формате JPG, PNG или WebP.",
    );
  }

  const mimeType = match[1];
  const base64 = match[2];

  if (!mimeType || !base64) {
    throw new BadRequestException("Не удалось прочитать изображение.");
  }

  const data = Buffer.from(base64, "base64");

  if (
    data.length === 0 ||
    data.length > 2 * 1024 * 1024 ||
    data.toString("base64") !== base64 ||
    !matchesImageSignature(data, mimeType)
  ) {
    throw new BadRequestException(
      "Файл не является корректным изображением JPG, PNG или WebP размером не более 2 МБ.",
    );
  }

  return { data, mimeType };
}