import PropTypes from 'prop-types';
import { AbilityProvider, Can as OriginalCan } from '@casl/react';
import useCurrentUserAbility from 'hooks/useCurrentUserAbility';

function Can({ children, ...props }) {
  const currentUserAbility = useCurrentUserAbility();

  return (
    <AbilityProvider value={currentUserAbility}>
      <OriginalCan {...props}>
        {typeof children === 'function'
          ? ({ isAllowed, ability }) => children(isAllowed, ability)
          : children}
      </OriginalCan>
    </AbilityProvider>
  );
}

Can.propTypes = {
  I: PropTypes.string.isRequired,
  a: PropTypes.string,
  an: PropTypes.string,
  passThrough: PropTypes.bool,
  children: PropTypes.oneOfType([PropTypes.node, PropTypes.func]).isRequired,
};

export default Can;
