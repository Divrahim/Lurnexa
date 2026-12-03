const express = require('express');
const { applyCoreMiddlewares, notFoundHandler } = require('./middlewares/coreMiddlewares');
const errorHandler = require('./middlewares/errorHandler');
const healthRoutes = require('./routes/health.routes');

const app = express();

app.use(express.json());

applyCoreMiddlewares(app);
app.use(healthRoutes);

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
