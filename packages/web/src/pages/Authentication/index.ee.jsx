import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import PageTitle from 'components/PageTitle';
import Container from 'components/Container';
import useFormatMessage from 'hooks/useFormatMessage';
import useSamlAuthProvider from 'hooks/useSamlAuthProvider';
import SamlConfiguration from './SamlConfiguration.ee';
import RoleMappings from './RoleMappings.ee';
import useAdminSamlAuthProviders from 'hooks/useAdminSamlAuthProviders.ee';
function AuthenticationPage() {
  const formatMessage = useFormatMessage();

  const { data: adminSamlAuthProviders } = useAdminSamlAuthProviders();
  const samlAuthProviderId = adminSamlAuthProviders?.data?.[0]?.id;

  const { data, isLoading: isProviderLoading } = useSamlAuthProvider({
    samlAuthProviderId,
  });
  const provider = data?.data;

  return (
    <Container sx={{ py: 3, display: 'flex', justifyContent: 'center' }}>
      <Grid
        container
        size={{
          xs: 12,
          sm: 10,
          md: 9,
        }}
      >
        <Grid container sx={{ mb: [2, 5] }} size={12}>
          <PageTitle>{formatMessage('authenticationPage.title')}</PageTitle>
        </Grid>
        <Grid sx={{ pt: 5, pb: 5 }} size={12}>
          <Stack spacing={5}>
            <SamlConfiguration
              provider={provider}
              providerLoading={isProviderLoading}
            />
            <RoleMappings
              provider={provider}
              providerLoading={isProviderLoading}
            />
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
export default AuthenticationPage;
