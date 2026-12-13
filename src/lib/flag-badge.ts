// Round flag badges drawn for MapLibre symbol layers (map.addImage), on the home globe (with the
// event count) and the /church globe. Browser only. Drawn at twice the size: add with pixelRatio 2.
// The image's middle is the flag's middle, so the badge sits centred on its point.
export async function flagBadge(src: string, { size = 28, count, locale = "ko" }: { size?: number; count?: number; locale?: string } = {}): Promise<ImageData> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = 2, ring = size >= 24 ? 2.5 : 2;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const font = `700 11px "Noto Sans KR", Arial, sans-serif`;
  const label = count === undefined ? "" : count.toLocaleString(locale);
  context.font = font;
  const pillWidth = label ? Math.ceil(context.measureText(label).width) + 12 : 0, pillHeight = label ? 16 : 0;
  const width = Math.max(size + ring * 2, pillWidth) + 8;
  const height = label ? 2 * (size / 2 + 2 + pillHeight + 3) : size + ring * 2 + 8;
  canvas.width = width * scale; canvas.height = height * scale;
  context.scale(scale, scale);
  const cx = width / 2, cy = height / 2, radius = size / 2;
  context.shadowColor = "#182c4c40"; context.shadowBlur = 5; context.shadowOffsetY = 1;
  context.fillStyle = "#fff";
  context.beginPath(); context.arc(cx, cy, radius + ring, 0, Math.PI * 2); context.fill();
  context.shadowColor = "transparent";
  context.save();
  context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.clip();
  context.drawImage(image, cx - radius, cy - radius, size, size);
  context.restore();
  if (label) {
    // The count, on a pill over the bottom of the ring.
    const top = cy + radius - 4, left = cx - pillWidth / 2;
    context.fillStyle = "#14213d"; context.strokeStyle = "#fff"; context.lineWidth = 1.5;
    context.beginPath(); context.roundRect(left, top, pillWidth, pillHeight, pillHeight / 2); context.fill(); context.stroke();
    context.fillStyle = "#fff"; context.font = font; context.textAlign = "center"; context.textBaseline = "middle";
    context.fillText(label, cx, top + pillHeight / 2 + 0.5);
  }
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
