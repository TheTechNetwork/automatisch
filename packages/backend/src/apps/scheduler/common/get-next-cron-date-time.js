import { DateTime } from 'luxon';
import { CronExpressionParser } from 'cron-parser';

export default function getNextCronDateTime(cronString) {
  const cronDate = CronExpressionParser.parse(cronString);
  const matchingNextCronDateTime = cronDate.next();
  const matchingNextDateTime = DateTime.fromJSDate(
    matchingNextCronDateTime.toDate()
  );

  return matchingNextDateTime;
}
