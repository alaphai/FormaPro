// Écrit src/environments/environment.prod.ts à partir de la variable d'environnement API_URL.
// Exemple (Render, Netlify...) : API_URL=https://forma-pro-api.onrender.com/api
const fs = require('fs');
const path = require('path');

const apiUrl = (process.env.API_URL || '/api').trim().replace(/\/+$/, '');
if (!/^(https?:\/\/[^\s'"`\\]+|\/[^\s'"`\\]*)$/.test(apiUrl)) {
  console.error(`API_URL invalide : « ${apiUrl} ». Exemple : https://mon-api.onrender.com/api`);
  process.exit(1);
}

const file = path.join(__dirname, '..', 'src', 'environments', 'environment.prod.ts');
fs.writeFileSync(file, `// Fichier généré par scripts/set-env.js : ne pas modifier à la main.
export const environment = {
  production: true,
  apiUrl: '${apiUrl}'
};
`);
console.log(`environment.prod.ts : apiUrl = ${apiUrl}`);
