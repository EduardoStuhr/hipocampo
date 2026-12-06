// Inner stone opening measured on peca-16-hd.webp (1712 x 1408).
// Clockwise from the top left. Keep the photographed stone surround intact.
const PHOTO_SIZE = [1712, 1408]
const PHOTO_CORNERS = [[462, 1038], [571, 1045], [553, 1345], [447, 1343]]

export function photoOpeningCorners(houseData, toWorld) {
  return PHOTO_CORNERS.map(([x, y]) => toWorld(
    houseData.x + x / PHOTO_SIZE[0] * houseData.w,
    houseData.y + y / PHOTO_SIZE[1] * houseData.h,
  ))
}
export const photoWidth = PHOTO_SIZE[0]
