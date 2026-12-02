import Image from "next/image";
import styles from "./page-loading.module.css";

type PageLoadingProps = {
  fullScreen?: boolean;
  message?: string;
};

export default function PageLoading({
  fullScreen = false,
  message = "Loading…",
}: PageLoadingProps) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className={`${styles.loading} ${fullScreen ? styles.fullScreen : ""}`}
      role="status"
    >
      <div aria-hidden="true" className={styles.mark}>
        <span className={styles.ring} />
        <Image
          alt=""
          className={styles.logo}
          height={59}
          priority
          src="/ilphotox-shop-logo.png"
          width={120}
        />
      </div>
      <p className={styles.message}>{message}</p>
    </div>
  );
}
