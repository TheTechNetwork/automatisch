import {
  createMongoAbility,
  fieldPatternMatcher,
  mongoQueryMatcher,
} from '@casl/ability';

// Must be kept in sync with `packages/backend/src/helpers/user-ability.js`!
export default function userAbility(user) {
  const permissions = user?.permissions;
  const role = user?.role;

  // We're not using mongo, but our fields, conditions match
  const options = {
    conditionsMatcher: mongoQueryMatcher,
    fieldMatcher: fieldPatternMatcher,
  };

  if (!role || !permissions) {
    return createMongoAbility([], options);
  }

  if (role.isAdmin) {
    return createMongoAbility([{ subject: 'all', action: 'manage' }], options);
  }

  return createMongoAbility(permissions, options);
}
