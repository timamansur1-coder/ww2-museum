import styles from './layout.module.css';

export function SkipLink({ targetId }: { targetId: string }) {
  return (
    <a className={styles.skipLink} href={`#${targetId}`}>
      Перейти к содержанию
    </a>
  );
}
