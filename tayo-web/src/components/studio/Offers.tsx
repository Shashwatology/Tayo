"use client";
import { useState } from "react";
import { offerCash } from "@/lib/studio/model";
import { ExitPrep } from "./ExitPrep";
const defaults = {
  name: "",
  fixed: 0,
  variable: 0,
  bonus: 0,
  equity: 0,
  payout: 100,
};
const titles = {
  fixed: "Annual fixed pay",
  variable: "Annual target variable",
  bonus: "Year-one joining bonus",
  equity: "Quoted equity grant",
  payout: "Expected variable payout (%)",
};
const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
export function Offers({ candidate }: { candidate: string }) {
  const [offers, setOffers] = useState([{ ...defaults }, { ...defaults }]);
  const cash = offers.map((o) =>
    offerCash(o.fixed, o.variable, o.bonus, o.payout),
  );
  const hasValues = offers.every((o) => o.fixed + o.variable + o.bonus > 0);
  return (
    <>
      <div className="stu-offers">
        {offers.map((o, i) => (
          <section className="stu-panel" key={i}>
            <div className="stu-panel-title">
              <h2>Offer {i === 0 ? "A" : "B"}</h2>
              <span className="stu-meta">INR</span>
            </div>
            <label>
              Employer
              <input
                value={o.name}
                maxLength={100}
                onChange={(e) =>
                  setOffers((prev) =>
                    prev.map((other, j) =>
                      j === i ? { ...other, name: e.target.value } : other,
                    ),
                  )
                }
              />
            </label>
            {Object.entries(titles).map(([field, title]) => {
              const k = field as keyof typeof titles;
              return (
                <label key={k}>
                  {title}
                  <input
                    type="number"
                    min="0"
                    max={k === "payout" ? 100 : 10000000000}
                    value={o[k] || ""}
                    placeholder="0"
                    onChange={(e) => {
                      const max = k === "payout" ? 100 : 10000000000;
                      const n = Math.min(
                        max,
                        Math.max(0, Number(e.target.value) || 0),
                      );
                      setOffers((prev) =>
                        prev.map((other, j) =>
                          j === i ? { ...other, [k]: n } : other,
                        ),
                      );
                    }}
                  />
                </label>
              );
            })}
            <div className="stu-ledger">
              <span>Expected year-one cash</span>
              <strong>{rupees(cash[i])}</strong>
            </div>
            <small>Equity grant tracked separately · {rupees(o.equity)}</small>
          </section>
        ))}
      </div>
      <section className="stu-panel">
        <h2>Negotiation notes</h2>
        {hasValues && (
          <p>
            {cash[0] === cash[1]
              ? "The two offers have equal expected year-one cash."
              : (offers[cash[0] > cash[1] ? 0 : 1].name ||
                  "Offer " + (cash[0] > cash[1] ? "A" : "B")) +
                " leads by " +
                rupees(Math.abs(cash[0] - cash[1])) +
                " in expected year-one cash."}
          </p>
        )}
        <p>
          “Could we review the fixed component, the variable payout history and
          the joining-bonus repayment clause before I decide?”
        </p>
        <small>
          Figures are pre-tax estimates. Confirm vesting, benefits,
          notice-period buyout and variable-pay conditions in writing.
        </small>
      </section>
      <ExitPrep candidate={candidate} />
    </>
  );
}
