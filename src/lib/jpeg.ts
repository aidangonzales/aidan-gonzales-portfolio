/**
 * Minimal, dependency-free JPEG reader for server-side use.
 *
 * Reads pixel dimensions from the SOF marker and a small set of camera EXIF
 * tags from the APP1 segment. This exists so photographs can be dropped into
 * a folder with no manifest: everything the site needs to lay out and caption
 * an image is read from the file itself at build time.
 *
 * Only the tags actually surfaced in the UI are parsed. Anything unreadable
 * degrades to `undefined` rather than throwing, so one malformed file cannot
 * break a build.
 */

export type JpegMeta = {
  width: number;
  height: number;
  /** f-number, e.g. 1.8 */
  aperture?: number;
  /** Human-formatted shutter speed, e.g. "1/250" or "2s" */
  shutter?: string;
  iso?: number;
  /** Focal length in mm */
  focalLength?: number;
  /** EXIF DateTimeOriginal, normalised to "YYYY-MM-DD" */
  takenOn?: string;
  /** Time of day from the same tag, as "HH:MM" in the camera's local time. */
  takenAt?: string;
  /** Hour of day, 0-23, for grouping frames by time of night. */
  hour?: number;
  /** Camera body, e.g. "ILCE-6700" */
  camera?: string;
  lens?: string;
};

// EXIF tag ids we care about.
const TAG_MAKE = 0x010f;
const TAG_MODEL = 0x0110;
const TAG_EXIF_IFD = 0x8769;
const TAG_EXPOSURE_TIME = 0x829a;
const TAG_FNUMBER = 0x829d;
const TAG_ISO = 0x8827;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TAG_FOCAL_LENGTH = 0x920a;
const TAG_LENS_MODEL = 0xa434;

type Rational = { numerator: number; denominator: number };
type TagValue = number | string | Rational | undefined;

/**
 * Parse dimensions and EXIF from a JPEG buffer.
 * Returns null only if the buffer is not a JPEG or has no SOF marker.
 */
export function readJpegMeta(buf: Buffer): JpegMeta | null {
  // SOI
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;

  let dims: { width: number; height: number } | null = null;
  let exif: Partial<JpegMeta> = {};

  let offset = 2;

  while (offset < buf.length - 1) {
    // Markers are 0xFF followed by a type byte; fill bytes (0xFF) are skipped.
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = buf[offset + 1];

    // Standalone markers without a payload.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    // Start of scan: image data follows, nothing else to read.
    if (marker === 0xda || marker === 0xd9) break;

    const segmentLength = buf.readUInt16BE(offset + 2);
    const payloadStart = offset + 4;
    const payloadLength = segmentLength - 2;

    if (payloadLength < 0 || payloadStart + payloadLength > buf.length) break;

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof && !dims) {
      // SOF payload: precision(1) height(2) width(2) ...
      dims = {
        height: buf.readUInt16BE(payloadStart + 1),
        width: buf.readUInt16BE(payloadStart + 3),
      };
    } else if (marker === 0xe1 && payloadLength >= 6) {
      // APP1 — check for the "Exif\0\0" signature.
      const isExif =
        buf.toString("ascii", payloadStart, payloadStart + 4) === "Exif" &&
        buf[payloadStart + 4] === 0x00;

      if (isExif) {
        try {
          exif = { ...readExif(buf, payloadStart + 6), ...exif };
        } catch {
          // Ignore malformed EXIF; dimensions still work.
        }
      }
    }

    offset = payloadStart + payloadLength;
  }

  if (!dims) return null;

  return { ...dims, ...exif };
}

/** Parse the TIFF structure inside an APP1/Exif segment. */
function readExif(buf: Buffer, tiffStart: number): Partial<JpegMeta> {
  if (tiffStart + 8 > buf.length) return {};

  const byteOrder = buf.toString("ascii", tiffStart, tiffStart + 2);
  const littleEndian = byteOrder === "II";
  if (!littleEndian && byteOrder !== "MM") return {};

  const u16 = (at: number) =>
    littleEndian ? buf.readUInt16LE(at) : buf.readUInt16BE(at);
  const u32 = (at: number) =>
    littleEndian ? buf.readUInt32LE(at) : buf.readUInt32BE(at);

  // 42 magic
  if (u16(tiffStart + 2) !== 0x002a) return {};

  const ifd0Offset = u32(tiffStart + 4);
  const tags = new Map<number, TagValue>();

  const readIfd = (ifdOffset: number) => {
    const base = tiffStart + ifdOffset;
    if (base + 2 > buf.length) return;

    const entryCount = u16(base);

    for (let i = 0; i < entryCount; i++) {
      const entry = base + 2 + i * 12;
      if (entry + 12 > buf.length) return;

      const tag = u16(entry);
      const type = u16(entry + 2);
      const count = u32(entry + 4);
      const valueField = entry + 8;

      const typeSize =
        type === 1 || type === 2 || type === 6 || type === 7
          ? 1
          : type === 3 || type === 8
            ? 2
            : type === 4 || type === 9 || type === 11
              ? 4
              : type === 5 || type === 10 || type === 12
                ? 8
                : 0;

      if (typeSize === 0) continue;

      const totalSize = typeSize * count;
      const dataOffset =
        totalSize <= 4 ? valueField : tiffStart + u32(valueField);

      if (dataOffset < 0 || dataOffset + Math.min(totalSize, 4) > buf.length) {
        continue;
      }

      let value: TagValue;

      if (type === 2) {
        // ASCII, count includes the trailing NUL.
        const end = Math.min(dataOffset + count, buf.length);
        value = buf.toString("ascii", dataOffset, end).replace(/\0.*$/, "").trim();
      } else if (type === 3) {
        value = u16(dataOffset);
      } else if (type === 4) {
        value = u32(dataOffset);
      } else if (type === 5 || type === 10) {
        if (dataOffset + 8 <= buf.length) {
          value = {
            numerator: u32(dataOffset),
            denominator: u32(dataOffset + 4),
          };
        }
      }

      if (value !== undefined) tags.set(tag, value);
    }
  };

  readIfd(ifd0Offset);

  const exifIfd = tags.get(TAG_EXIF_IFD);
  if (typeof exifIfd === "number") readIfd(exifIfd);

  return shapeExif(tags);
}

function toNumber(value: TagValue): number | undefined {
  if (typeof value === "number") return value;
  if (value && typeof value === "object") {
    if (!value.denominator) return undefined;
    return value.numerator / value.denominator;
  }
  return undefined;
}

function toText(value: TagValue): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Map raw tags onto the fields the UI displays. */
function shapeExif(tags: Map<number, TagValue>): Partial<JpegMeta> {
  const meta: Partial<JpegMeta> = {};

  const aperture = toNumber(tags.get(TAG_FNUMBER));
  if (aperture) meta.aperture = Math.round(aperture * 10) / 10;

  const exposure = toNumber(tags.get(TAG_EXPOSURE_TIME));
  if (exposure && exposure > 0) {
    meta.shutter =
      exposure >= 1
        ? `${Math.round(exposure * 10) / 10}s`
        : `1/${Math.round(1 / exposure)}`;
  }

  const iso = toNumber(tags.get(TAG_ISO));
  if (iso) meta.iso = Math.round(iso);

  const focal = toNumber(tags.get(TAG_FOCAL_LENGTH));
  if (focal) meta.focalLength = Math.round(focal);

  // EXIF dates look like "2026:04:22 21:25:54".
  const taken = toText(tags.get(TAG_DATE_TIME_ORIGINAL));
  if (taken) {
    const match = taken.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);
    if (match) {
      meta.takenOn = `${match[1]}-${match[2]}-${match[3]}`;
      meta.takenAt = `${match[4]}:${match[5]}`;
      meta.hour = Number(match[4]);
    } else {
      // Some files carry the date without a usable time component.
      const dateOnly = taken.match(/^(\d{4}):(\d{2}):(\d{2})/);
      if (dateOnly) {
        meta.takenOn = `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
      }
    }
  }

  const model = toText(tags.get(TAG_MODEL));
  const make = toText(tags.get(TAG_MAKE));
  if (model) {
    // "SONY" + "ILCE-6700" reads better as just the model for known makes.
    meta.camera = make && !model.toUpperCase().includes(make.toUpperCase())
      ? `${make} ${model}`
      : model;
  }

  const lens = toText(tags.get(TAG_LENS_MODEL));
  if (lens) meta.lens = lens;

  return meta;
}
