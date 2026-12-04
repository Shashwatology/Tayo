import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./account.module.css";
import { StudioLink } from "./StudioLink";

export function AccountFrame({children}: {children: React.ReactNode}) {
  return <div className={styles.shell}>
    <header className={styles.nav}><Link href="/" aria-label="Tayo home" className={styles.brand}>Tayo<span>.</span></Link>
      <nav aria-label="Account navigation"><Link href="/plans">Plans</Link><StudioLink><ArrowUpRight size={15} /></StudioLink></nav>
    </header>
    {children}
    <footer className={styles.footer}><span>Tayo</span><Link href="/shield">InterviewShield <ArrowUpRight size={13} /></Link></footer>
  </div>;
}
