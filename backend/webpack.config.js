const path = require('path');

module.exports = {
  entry: './src/sdk/PaymentGateway.js',
  output: {
    filename: 'checkout.js',
    path: path.resolve(__dirname, '../dashboard'), // Output directly to the dashboard folder
  },
  mode: 'production',
};