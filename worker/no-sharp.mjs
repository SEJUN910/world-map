// Native sharp is unavailable in workerd. The OG route already handles this
// by keeping JPEG/PNG and rendering a text card for unsupported formats.
export default function sharp() {
  throw new Error("Native image processing unavailable on Workers");
}
