import type { APIRoute } from 'astro';
import { jobsClientPayload } from '../../lib/jobsData';

export const prerender = true;

/** Slim snapshot the jobs page filters in the browser. Regenerated on each build from src/data/jobs.json. */
export const GET: APIRoute = () => {
  return new Response(JSON.stringify(jobsClientPayload()), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
};
