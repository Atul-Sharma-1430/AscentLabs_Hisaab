import { getAvatarPalette, getInitials } from "../utils/storage.js";

export function Avatar({ name, color, size = 30 }) {
  const palette = getAvatarPalette(color);
  const fontSize = Math.max(10, Math.round(size * 0.37));
  return (
    <span
      className="avatar"
      title={name}
      style={{
        width: size,
        height: size,
        fontSize,
        backgroundColor: palette.bg,
        color: palette.fg,
      }}
    >
      {getInitials(name)}
    </span>
  );
}
