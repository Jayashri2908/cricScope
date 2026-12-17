import { initials } from "@/lib/format";

export type PlayerAvatarProps = {
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Title tooltip text; omit for purely decorative avatars. */
  title?: string;
};

/**
 * Generated-initials monogram — the only player imagery in CricScope
 * (no copyrighted logos or photographs, per the data policy).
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
