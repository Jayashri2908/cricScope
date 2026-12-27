/**
 * Openly licensed player portraits shown in the animated profile hero stage.
 *
 * Only list images we can credit properly: each entry carries an alt text and
 * a source link / licence shown beneath the portrait. Players without an entry
 * fall back to the generated animated monogram stage.
 */
export type PlayerMedia = {
  /** Path under web/public. Transparent WebP cutout, full torso, bottom-aligned. */
  src: string;
  alt: string;
  /** Short photographer / publisher credit, e.g. "PMO India". */
  credit: string;
  /** Licence short name, e.g. "GODL-India" or "CC BY-SA 4.0". */
  license: string;
  /** Commons file page or original source page. */
  sourceUrl: string;
};

export const PLAYER_MEDIA: Record<string, PlayerMedia> = {
  ba607b88: {
    src: "/players/ba607b88.webp",
    alt: "Virat Kohli in India whites at Narendra Modi Stadium, March 2023",
    credit: "PMO India",
    license: "GODL-India",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Virat_Kohli_during_the_India_vs_Aus_4th_Test_match_at_Narendra_Modi_Stadium_on_09_March_2023.jpg",
  },
};
