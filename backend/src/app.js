const express = require('express');
const { applyCoreMiddlewares, notFoundHandler } = require('./middlewares/coreMiddlewares');

const app = express();

app.use(express.json());

applyCoreMiddlewares(app);

app.use(notFoundHandler);

// app.get('/', (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: 'Lurnexa API is running (JavaScript)',
//   });
// });

module.exports = app;
