/**
 * Bastrop County job snapshot for /jobs.
 *
 * A daily refresh replaces src/data/jobs.json (the collector's jobs.json)
 * and src/data/jobs-metrics.json, then rebuilds the site. The page counts
 * and cards come from jobs.json. Do not fill in pay, dates, or employers by hand.
 */
import rawJobs from '../data/jobs.json' with { type: 'json' };
import { assertJobRecords, snapshotCollectedAt, toJobView, type JobRecord, type JobView } from './jobs.ts';

export const jobRecords: JobRecord[] = assertJobRecords(rawJobs);

export function jobViews(): JobView[] {
  return jobRecords.map(toJobView);
}

export function jobsClientPayload(): { collectedAt: string; jobs: JobView[] } {
  return {
    collectedAt: snapshotCollectedAt(jobRecords),
    jobs: jobViews(),
  };
}
