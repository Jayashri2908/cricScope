import { initials } from "@/lib/format";

export type PlayerAvatarProps = {
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Title tooltip text; omit for purely decorative avatars. */
  title?: string;
};

/**
 * Generated-initials monogram — the only player imagery in CricScope
 * (no copyrighted logos; profile hero photos are openly licensed and
 * credited separately via PLAYER_MEDIA).
 */
export function PlayerAvatar({ name, size = "md", title }: PlayerAvatarProps) {
  return (
    <span
      className={`avatar avatar-${size}`}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {initials(name)}
    </span>
  );
}
