const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');

const options = {
  key: fs.readFileSync(path.join(__dirname, './automatisch.io+4-key.pem')),
  cert: fs.readFileSync(path.join(__dirname, './automatisch.io+4.pem')),
};

const server = https.createServer(options, (req, res) => {
  const data = {
    id: '7f22d7dd-1fda-4482-83fa-f35bf974a21f',
    name: 'Mocked license',
    expireAt: '2030-08-09T10:56:54.144Z',
  };

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
});

server
  .once('listening', () => {
    console.log('The mock server is up.');
  })
  .listen(443);
