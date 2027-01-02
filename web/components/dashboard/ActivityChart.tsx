import type { CSSProperties } from 'react';

import { Card, Empty } from '@/components/UI';
import styles from '@/app/dashboard.module.css';

export type ActivityDay = {
  date: string;
  jobs: number;
  submitted: number;
};

export function ActivityChart({ trend, days }: { trend: ActivityDay[]; days: number }) {
  const max = Math.max(1, ...trend.flatMap(day => [day.jobs, day.submitted]));
  const formatDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' });

  function barSize(value: number): CSSProperties {
    return { '--bar-size': `${(value / max) * 100}%` } as CSSProperties;
  }

  return (
    <Card className={styles.activityCard} aria-label="Activité récente">
      <div className={styles.sectionHeading}>
        <div>
          <span className={styles.eyebrow}>{days} jours</span>
          <h2>Activité récente</h2>
        </div>
        {trend.length > 0 && (
          <div className={styles.legend} aria-hidden="true">
            <span><i className={styles.legendJobs} />Offres détectées</span>
            <span><i className={styles.legendSubmitted} />Candidatures envoyées</span>
          </div>
        )}
      </div>
      {trend.length === 0 ? (
        <Empty>Aucune donnée d’activité disponible sur cette période.</Empty>
      ) : (
        <ul className={styles.activityChart} aria-label="Activité par jour" role="list">
          {trend.map(day => (
            <li className={styles.activityDay} key={day.date}>
              <time dateTime={day.date}>{formatDay.format(new Date(`${day.date}T12:00:00`))}</time>
              <div className={styles.barArea} aria-hidden="true">
                <span className={styles.jobBar} style={barSize(day.jobs)} />
                <span className={styles.submittedBar} style={barSize(day.submitted)} />
              </div>
              <div className={styles.activityValues}>
                <span><span className={styles.screenReaderOnly}>Offres détectées : </span>{day.jobs}</span>
                <span aria-hidden="true"> / </span>
                <span><span className={styles.screenReaderOnly}>Candidatures envoyées : </span>{day.submitted}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
