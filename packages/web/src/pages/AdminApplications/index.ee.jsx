import * as React from 'react';
import Grid from '@mui/material/Grid';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';

import PageTitle from 'components/PageTitle';
import Container from 'components/Container';
import SearchInput from 'components/SearchInput';
import AppRow from 'components/AppRow';
import * as URLS from 'config/urls';
import useFormatMessage from 'hooks/useFormatMessage';
import useApps from 'hooks/useApps';

function AdminApplications() {
  const formatMessage = useFormatMessage();
  const [appName, setAppName] = React.useState('');

  const { data: apps, isLoading: isAppsLoading } = useApps({
    name: appName,
  });

  const onSearchChange = React.useCallback((event) => {
    setAppName(event.target.value);
  }, []);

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
        <Grid
          container
          size={12}
          sx={{ mb: [0, 3] }}
          columnSpacing={1.5}
          rowSpacing={3}
        >
          <Grid
            container
            size={{
              xs: 'grow',
              sm: 'grow',
            }}
            sx={{
              alignItems: 'center',
              order: { xs: 0 },
            }}
          >
            <PageTitle>{formatMessage('adminApps.title')}</PageTitle>
          </Grid>
          <Grid
            size={{
              xs: 12,
              sm: 'auto',
            }}
            sx={{
              order: { xs: 2, sm: 1 },
            }}
          >
            <SearchInput onChange={onSearchChange} />
          </Grid>
        </Grid>

        <Grid size={12}>
          <Divider sx={{ mt: [2, 0], mb: 2 }} />
        </Grid>

        {isAppsLoading && (
          <CircularProgress
            data-test="apps-loader"
            sx={{ display: 'block', margin: '20px auto' }}
          />
        )}

        {!isAppsLoading &&
          apps?.data?.map((app) => (
            <Grid key={app.name} size={12}>
              <AppRow application={app} url={URLS.ADMIN_APP(app.key)} />
            </Grid>
          ))}
      </Grid>
    </Container>
  );
}
export default AdminApplications;
