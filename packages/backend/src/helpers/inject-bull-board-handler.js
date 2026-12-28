import appConfig from '@/config/app.js';
import basicAuth from '@/helpers/basic-auth.js';

const injectBullBoardHandler = async (app, serverAdapter) => {
  if (
    !appConfig.enableBullMQDashboard ||
    !appConfig.bullMQDashboardUsername ||
    !appConfig.bullMQDashboardPassword
  )
    return;

  const queueDashboardBasePath = '/admin/queues';
  serverAdapter.setBasePath(queueDashboardBasePath);

  app.use(
    queueDashboardBasePath,
    basicAuth({
      username: appConfig.bullMQDashboardUsername,
      password: appConfig.bullMQDashboardPassword,
    }),
    serverAdapter.getRouter()
  );
};

export default injectBullBoardHandler;
