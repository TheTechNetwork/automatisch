import { hasLegacyRepeatableKeyShape } from 'bullmq';
import { validate as isUuid } from 'uuid';

import Engine from '@/engine/index.js';
import logger from '@/helpers/logger.js';
import Flow from '@/models/flow.js';
import flowQueue from '@/queues/flow.js';
import removeCancelledSubscriptionsQueue from '@/queues/remove-cancelled-subscriptions.ee.js';

/**
 * Before version 6, BullMQ stored recurring jobs as "repeatable jobs", under
 * keys such as `name:id:endDate:timezone:pattern`. Version 6 has job schedulers
 * instead and doesn't schedule the next run of a repeatable job, so without this
 * migration the polling flows of an existing installation would stop silently.
 *
 * It is safe to run at every start, and from several workers at once.
 */
const getLegacyKeys = async (queue) => {
  const client = await queue.getBackend().client;
  const keys = await client.zrange(queue.toKey('repeat'), 0, -1);

  return keys.filter(hasLegacyRepeatableKeyShape);
};

const removeLegacyJobs = async (queue, legacyKeys) => {
  const client = await queue.getBackend().client;
  const delayedJobs = await queue.getDelayed();

  for (const job of delayedJobs) {
    const key = job?.repeatJobKey || job?.opts?.repeatJobKey;

    if (legacyKeys.includes(key)) await job.remove();
  }

  // Remove the keys last, so that an interrupted migration starts over.
  await client.zrem(queue.toKey('repeat'), ...legacyKeys);
};

const migrateFlows = async () => {
  const legacyKeys = await getLegacyKeys(flowQueue);

  if (!legacyKeys.length) return;

  for (const key of legacyKeys) {
    const [, flowId, , , ...patternParts] = key.split(':');
    const flow = isUuid(flowId) && (await Flow.query().findById(flowId));

    if (!flow?.active) continue;

    await Engine.runInBackground({
      jobId: flow.id,
      flowId: flow.id,
      repeat: { pattern: patternParts.join(':') },
    });
  }

  await removeLegacyJobs(flowQueue, legacyKeys);

  logger.info(`Migrated ${legacyKeys.length} scheduled flow(s).`);
};

const migrateDailyQueue = async (queue) => {
  // The queue itself already adds its new scheduler when it is created.
  const legacyKeys = await getLegacyKeys(queue);

  if (legacyKeys.length) await removeLegacyJobs(queue, legacyKeys);
};

const migrateRepeatableJobs = async () => {
  await migrateFlows();
  await migrateDailyQueue(removeCancelledSubscriptionsQueue);
};

export default migrateRepeatableJobs;
