"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { download } from "@/lib/studio/files";
import { exitChecklist, noticeBuyout, resignation } from "@/lib/studio/exit";
export function ExitPrep({ candidate }: { candidate: string }) {
  const [days, setDays] = useState(""),
    [rate, setRate] = useState("");
  const [employer, setEmployer] = useState(""),
    [manager, setManager] = useState(""),
    [date, setDate] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const total = noticeBuyout(days, rate);
  const draft = resignation(candidate, employer, manager, date);
  const checklist = exitChecklist
    .map((g) =>
      [
        g.category,
        ...g.items.map(
          (item) => (checked.includes(item) ? "[x] " : "[ ] ") + item,
        ),
      ].join("\n"),
    )
    .join("\n\n");
  return (
    <section className="stu-panel">
      <h2>Exit preparation</h2>
      <details>
        <summary>Estimate notice-period buyout</summary>
        <p>
          Enter the remaining days you plan to buy out and the daily rate your
          employer confirms.
        </p>
        <div className="stu-pair">
          <label>
            Unserved notice days
            <input
              type="number"
              min={0}
              max={730}
              step={1}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </label>
          <label>
            Agreed daily rate (₹)
            <input
              type="number"
              min={0}
              max={10000000}
              step="0.01"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </label>
        </div>
        <div className="stu-ledger" aria-live="polite">
          <span>Estimated buyout</span>
          <strong>
            {total === null
              ? "Enter valid days and rate"
              : new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                  maximumFractionDigits: 2,
                }).format(total)}
          </strong>
        </div>
      </details>
      <details>
        <summary>Prepare a resignation draft</summary>
        <div className="stu-pair">
          <label>
            Current employer
            <input
              maxLength={180}
              value={employer}
              onChange={(e) => setEmployer(e.target.value)}
            />
          </label>
          <label>
            Manager or addressee
            <input
              maxLength={120}
              value={manager}
              onChange={(e) => setManager(e.target.value)}
            />
          </label>
        </div>
        <label>
          Proposed last working day
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <pre>{draft}</pre>
        <button
          className="stu-outline"
          onClick={() => download("Tayo-resignation-draft.txt", draft)}
        >
          <Download size={15} /> Download resignation draft
        </button>
      </details>
      <details>
        <summary>Background verification &amp; portfolio checklist</summary>
        {exitChecklist.map((g) => (
          <fieldset key={g.category}>
            <legend>{g.category}</legend>
            {g.items.map((item) => (
              <label className="stu-check" key={item}>
                <input
                  type="checkbox"
                  checked={checked.includes(item)}
                  onChange={(e) =>
                    setChecked((current) =>
                      e.target.checked
                        ? [...current, item]
                        : current.filter((s) => s !== item),
                    )
                  }
                />
                {item}
              </label>
            ))}
          </fieldset>
        ))}
        <button
          className="stu-outline"
          onClick={() => download("Tayo-exit-checklist.txt", checklist)}
        >
          <Download size={15} /> Download checklist
        </button>
      </details>
    </section>
  );
}
