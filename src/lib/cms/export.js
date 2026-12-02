/** Source crop used with drawImage's bounded destination rectangle. */
export function coverCrop(
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
) {
  const scale = Math.max(
      targetWidth / sourceWidth,
      targetHeight / sourceHeight,
    ),
    width = targetWidth / scale,
    height = targetHeight / scale;
  return [
    (sourceWidth - width) / 2,
    (sourceHeight - height) / 2,
    width,
    height,
  ];
}
