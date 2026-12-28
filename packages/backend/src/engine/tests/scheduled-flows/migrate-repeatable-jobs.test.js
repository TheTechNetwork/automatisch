import { beforeEach, describe, expect, it } from 'vitest';
import Crypto from 'node:crypto';

import Engine from '@/engine/index.js';
import migrateRepeatableJobs from '@/helpers/migrate-repeatable-jobs.js';
import flowQueue from '@/queues/flow.js';
import { createFlow } from '@/factories/flow.js';

const EVERY_15_MINUTES = '*/15 * * * *';

describe('migrateRepeatableJobs', () => {
  let redis;

  // Stores a recurring job the way BullMQ 3 did.
  const addLegacyRepeatableJob = async (flowId) => {
    const nextRun = Date.now() + 10 * 60 * 1000;
    const key = `execute-flow:${flowId}:::${EVERY_15_MINUTES}`;
    const hash = Crypto.createHash('md5').update(key).digest('hex');
    const jobId = `repeat:${hash}:${nextRun}`;

    await redis.zadd(flowQueue.toKey('repeat'), nextRun, key);
    await redis.zadd(flowQueue.toKey('delayed'), nextRun * 0x1000 + 1, jobId);
    await redis.hset(flowQueue.toKey(jobId), {
      name: 'execute-flow',
      data: JSON.stringify({ flowId }),
      timestamp: Date.now(),
      delay: nextRun - Date.now(),
      priority: 0,
      rjk: key,
      opts: JSON.stringify({
        jobId,
        attempts: 0,
        prevMillis: nextRun,
        delay: nextRun - Date.now(),
        repeat: { jobId: flowId, pattern: EVERY_15_MINUTES, count: 1 },
      }),
    });

    return key;
  };

  beforeEach(async () => {
    redis = await flowQueue.getBackend().client;
  });

  it('should keep running published flows on their schedule, exactly once', async () => {
    const flow = await createFlow({ active: true });
    const legacyKey = await addLegacyRepeatableJob(flow.id);

    await migrateRepeatableJobs();
    await migrateRepeatableJobs();

    const schedulers = await flowQueue.getJobSchedulers();
    const delayedJobs = await flowQueue.getDelayed();

    expect(schedulers).toHaveLength(1);
    expect(schedulers[0].key).toBe(flow.id);
    expect(schedulers[0].pattern).toBe(EVERY_15_MINUTES);
    expect(delayedJobs).toHaveLength(1);
    expect(delayedJobs[0].name).toBe('execute-flow');
    expect(delayedJobs[0].data.flowId).toBe(flow.id);
    expect(delayedJobs[0].repeatJobKey).toBe(flow.id);
    expect(await redis.zscore(flowQueue.toKey('repeat'), legacyKey)).toBeNull();
  });

  it('should drop the schedules of unpublished and deleted flows', async () => {
    const flow = await createFlow({ active: false });
    await addLegacyRepeatableJob(flow.id);
    await addLegacyRepeatableJob(Crypto.randomUUID());

    await migrateRepeatableJobs();

    expect(await flowQueue.getJobSchedulers()).toHaveLength(0);
    expect(await flowQueue.getDelayed()).toHaveLength(0);
  });

  it('should leave new schedules and delayed steps alone', async () => {
    const flow = await createFlow({ active: true });
    const otherFlow = await createFlow({ active: true });

    await addLegacyRepeatableJob(flow.id);
    await Engine.runInBackground({
      flowId: otherFlow.id,
      jobId: otherFlow.id,
      repeat: { pattern: '0 * * * *' },
    });
    await Engine.runInBackground({
      flowId: flow.id,
      jobId: 'delayed-step',
      resumeStepId: Crypto.randomUUID(),
      resumeExecutionId: Crypto.randomUUID(),
      delay: 60 * 60 * 1000,
    });

    await migrateRepeatableJobs();

    const schedulers = await flowQueue.getJobSchedulers();
    const delayedJobs = await flowQueue.getDelayed();

    expect(
      Object.fromEntries(schedulers.map(({ key, pattern }) => [key, pattern]))
    ).toStrictEqual({
      [flow.id]: EVERY_15_MINUTES,
      [otherFlow.id]: '0 * * * *',
    });
    expect(delayedJobs).toHaveLength(3);
    expect(await flowQueue.getJob('delayed-step')).toBeDefined();
  });
});
