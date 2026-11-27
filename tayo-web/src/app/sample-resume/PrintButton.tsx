"use client";

import { Printer } from "lucide-react";
import styles from "./sample.module.css";

export function PrintButton() {
  return (
    <button
      className={styles.print}
      type="button"
      onClick={() => window.print()}
    >
      <Printer aria-hidden="true" size={16} />
      Print résumé
    </button>
  );
}
