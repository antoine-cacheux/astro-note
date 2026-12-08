/** Tests de la logique métier (Node pur, sans React Native). */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  // @noble/hashes est publié en ESM uniquement : on le fait passer par Babel.
  transformIgnorePatterns: ['/node_modules/(?!@noble/)'],
};
