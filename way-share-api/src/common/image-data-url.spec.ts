import { BadRequestException } from "@nestjs/common";
import { parseImageDataUrl } from "./image-data-url";

describe("parseImageDataUrl", () => {
  it("accepts image data whose signature matches its declared type", () => {
    const pngSignature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    expect(
      parseImageDataUrl(
        `data:image/png;base64,${pngSignature.toString("base64")}`,
      ),
    ).toEqual({ data: pngSignature, mimeType: "image/png" });
  });

  it("rejects a declared MIME type that does not match the file signature", () => {
    const notAnImage = Buffer.from("not an image");

    expect(() =>
      parseImageDataUrl(
        `data:image/png;base64,${notAnImage.toString("base64")}`,
      ),
    ).toThrow(BadRequestException);
  });
});
