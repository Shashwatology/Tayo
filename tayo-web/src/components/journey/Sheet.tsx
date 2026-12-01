import { ownerPicks, type SheetProfile } from "./data";
import s from "./journey.module.css";

/**
 * How many hinged strips the sheet is cut into. Nine, so that the hinges
 * after the third and sixth fold it into three like a letter.
 */
export const STRIPS = 9;

/**
 * Both sides of the story's résumé: the page the student starts with and the
 * page that leaves the agents. Decorative, so the parent hides it from
 * assistive technology; the chapter copy says the same thing in words.
 *
 * Everything that changes during the story is driven by custom properties set
 * on the sheet (`--scan`, `--pick`, `--wipe`, `--read`, `--stamp`), so every
 * strip's copy of the page stays in step.
 */
function Faces({ profile }: { profile: SheetProfile }) {
  return (
    <>
      <div
        className={
          s.face + " " + (profile.source === "owner" ? s.faceScan : s.faceOld)
        }
      >
        {profile.source === "owner" ? (
          ownerPicks.map(([left, top, right, bottom], index) => (
            <i
              className={s.pick}
              data-pick={index}
              key={index}
              style={{
                left: left * 100 + "%",
                top: top * 100 + "%",
                width: (right - left) * 100 + "%",
                height: (bottom - top) * 100 + "%",
              }}
            />
          ))
        ) : (
          <>
            <span className={s.shName}>{profile.name}</span>
            <span className={s.shHead}>{profile.headline}</span>
            <i className={s.shRule} />
            {profile.before.map(([label, line], index) => (
              <span className={s.shRow} key={label}>
                <b>{label}</b>
                <span className={s.pickLine} data-pick={index}>
                  {line}
                </span>
              </span>
            ))}
          </>
        )}
        <i className={s.scanLine} />
      </div>

      <div className={s.face + " " + s.faceNew}>
        <div className={s.newInner}>
          <i className={s.shBand} />
          <span className={s.shTag}>Tailored · {profile.role}</span>
          <span className={s.shName}>{profile.name}</span>
          <span className={s.shHead}>{profile.headline}</span>
          <i className={s.shRule} />
          <span className={s.shRow}>
            <b>{profile.evidenceLabel}</b>
          </span>
          <span className={s.shEvidence}>
            {profile.evidence}
            <svg
              className={s.pen + " " + s.penLine}
              data-pen="0"
              viewBox="0 0 100 10"
              preserveAspectRatio="none"
            >
              <path
                pathLength="1"
                d="M1 6.2C13 3.4 24 8 38 5.1S61 3.5 77 6.2 92 4.3 99 5.7"
              />
            </svg>
          </span>
          <span className={s.shRow}>
            <b>{profile.repoLabel}</b>
          </span>
          <span className={s.shRepo}>
            <em>
              {profile.repo.name}
              <svg
                className={s.pen + " " + s.penLoop}
                data-pen="1"
                viewBox="0 0 100 40"
                preserveAspectRatio="none"
              >
                <path
                  pathLength="1"
                  d="M11 24C6 9 38 2 68 4.5S99 16 94 27 62 39 31 36.5 3 29 13 13"
                />
              </svg>
            </em>
            {profile.repo.meta}
          </span>
          <span className={s.shRow}>
            <b>{profile.proofLabel}</b>
          </span>
          <span className={s.shProof}>
            {profile.proof}
            <svg
              className={s.pen + " " + s.penTick}
              data-pen="2"
              viewBox="0 0 20 20"
            >
              <path pathLength="1" d="M3 11.5 8 16.5 17.5 3.5" />
            </svg>
          </span>
        </div>
        {/* Beside the words, not among them: they are set at three times
            their drawn size (journey.module.css) and the stamp's ink is not. */}
        <span className={s.stamp}>Selected</span>
        <i className={s.wipeEdge} />
      </div>
    </>
  );
}

/**
 * The sheet is a chain of strips, each hinged to the one above. The scroll
 * engine rotates the hinges; at rest they are all flat. Each strip shows its
 * own slice of the same page.
 */
export function Sheet({
  profile,
  live = false,
  className = "",
}: {
  profile: SheetProfile;
  live?: boolean;
  className?: string;
}) {
  let chain: React.ReactNode = null;
  for (let index = STRIPS - 1; index >= 0; index--) {
    chain = (
      <div
        className={s.strip}
        data-j={live ? "strip" : undefined}
        data-first={index === 0 ? "" : undefined}
      >
        <div className={s.slice}>
          <div className={s.page} style={{ top: -index * 100 + "%" }}>
            <Faces profile={profile} />
          </div>
          <i className={s.shade} />
        </div>
        <i className={s.back} />
        {chain}
      </div>
    );
  }
  return (
    <div
      className={s.sheet + (className ? " " + className : "")}
      data-j={live ? "sheet" : undefined}
    >
      {chain}
    </div>
  );
}
