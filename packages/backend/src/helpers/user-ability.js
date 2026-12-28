import { createMongoAbility } from '@casl/ability';

// Must be kept in sync with `packages/web/src/helpers/userAbility.js`!
export default function userAbility(user) {
  const permissions = user?.permissions;
  const role = user?.role;

  if (!role || !permissions) {
    return createMongoAbility([]);
  }

  // We're not using mongo, but our fields, conditions match
  return createMongoAbility(permissions);
}
