const express = require('express');
const { applyCoreMiddlewares, notFoundHandler } = require('./middlewares/coreMiddlewares');
const errorHandler = require('./middlewares/errorHandler');
const healthRoutes = require('./routes/health.routes');
const swaggerUi = require('swagger-ui-express');
const { swaggerSpec } = require('./config/swagger');
const authRoutes = require('./routes/auth.routes');
const emailRoutes = require('./routes/email.routes');

const app = express();

app.use(express.json());

applyCoreMiddlewares(app);
app.use(healthRoutes);

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));
app.get('/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

app.use('/auth', authRoutes);
app.use('/emails', emailRoutes);

// routes mount point
app.use(notFoundHandler);
app.use(errorHandler);

// app.get('/', (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: 'Lurnexa API is running (JavaScript)',
//   });
// });

module.exports = app;
