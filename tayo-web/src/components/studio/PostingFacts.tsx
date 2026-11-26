import { channels, type PostingFacts as Facts } from "@/lib/studio/model";
export function PostingFacts({
  facts,
  update,
}: {
  facts: Facts;
  update: (patch: Partial<Facts>) => void;
}) {
  return (
    <details>
      <summary>Posting details &amp; application channel</summary>
      <p>
        Record the employer’s stated figures. Leave undisclosed terms empty.
      </p>
      <div className="stu-pair">
        <label>
          Application channel
          <select
            aria-label="Application channel"
            value={facts.channel ?? ""}
            onChange={(e) =>
              update({
                channel: (e.target.value as Facts["channel"]) || undefined,
              })
            }
          >
            <option value="">Unspecified</option>
            {channels.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Posting location
          <input
            maxLength={250}
            value={facts.location}
            onChange={(e) => update({ location: e.target.value })}
          />
        </label>
      </div>
      <div className="stu-pair">
        <label>
          Maximum annual CTC (₹ lakh)
          <input
            type="number"
            min={0}
            max={10000}
            step="0.01"
            value={facts.ctcLpa ?? ""}
            onChange={(e) =>
              update({
                ctcLpa:
                  e.target.value === ""
                    ? undefined
                    : Math.min(10000, Math.max(0, e.target.valueAsNumber)),
              })
            }
          />
        </label>
        <label>
          Maximum accepted notice (days)
          <input
            type="number"
            min={0}
            max={730}
            step={1}
            value={facts.noticeDays ?? ""}
            onChange={(e) =>
              update({
                noticeDays:
                  e.target.value === ""
                    ? undefined
                    : Math.min(
                        730,
                        Math.max(0, Math.trunc(e.target.valueAsNumber)),
                      ),
              })
            }
          />
        </label>
      </div>
    </details>
  );
}
