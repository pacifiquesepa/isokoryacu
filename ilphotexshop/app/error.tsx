"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import styles from "./error.module.css";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Marketplace page failed to load", error);
  }, [error]);

  return (
    <main className={styles.page}>
      <section aria-labelledby="error-title" className={styles.card}>
        <Link aria-label="ILPhotoX Shop home" className={styles.brand} href="/">
          <Image
            alt="ILPhotoX Shop"
            className={styles.logo}
            height={59}
            priority
            src="/ilphotox-shop-logo.png"
            width={120}
          />
        </Link>

        <div aria-hidden="true" className={styles.errorMark}>
          !
        </div>
        <p className={styles.eyebrow}>A temporary problem occurred</p>
        <h1 id="error-title" className={styles.title}>
          We couldn’t load this page
        </h1>
        <p className={styles.message} role="alert">
          Something went wrong while opening the marketplace. Please try again.
        </p>

        <div className={styles.actions}>
          <button className={styles.retry} onClick={reset} type="button">
            Try again
          </button>
          <Link className={styles.home} href="/">
            Return to home
          </Link>
        </div>

        <p className={styles.help}>
          If the problem continues, please come back in a little while.
        </p>
      </section>
    </main>
  );
}
