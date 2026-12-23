import { useRef } from 'react';
import styles from './About.module.css';

const CASE_STUDY = 'https://mikekeegan.com/work/sports-parity';
const SOURCE = 'https://github.com/mkeegan27/sports-parity';

/** "What is this?": the idea in a few sentences, and where to read more. */
export function About() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={styles.open} onClick={() => ref.current?.showModal()}>
        What is this?
      </button>
      <dialog
        ref={ref}
        className={styles.dialog}
        aria-labelledby="about-title"
        onClick={(e) => {
          // A click on the backdrop (the dialog element itself, outside its content) closes it.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className={styles.content}>
          <h2 id="about-title" className={styles.title}>
            Everybody beats somebody
          </h2>
          <p>
            A circle of parity is a loop through every team in a league where each team beat the
            next one. When it closes, you can follow the wins from the best team to the worst and
            all the way back.
          </p>
          <p>
            This site looks for that circle after every week of the season. Until it closes, the
            site shows how many results away it is and which games could finish it.
          </p>
          <p>In graph terms, it’s a search for a Hamiltonian cycle, drawn in WebGL.</p>
          <div className={styles.links}>
            <a href={CASE_STUDY}>How I built it</a>
            <a href={SOURCE}>Code on GitHub</a>
          </div>
          <form method="dialog">
            <button type="submit" className={styles.close}>
              Close
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
