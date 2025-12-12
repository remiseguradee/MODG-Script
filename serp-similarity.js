const https = require('https');

const D4S_LOGIN = "contact@la-refonte.fr";
const D4S_API_KEY = "7f32489c0751a806";

// Paires à comparer : [nouveau mot-clé, mot-clé existant potentiellement similaire]
const pairesAComparer = [
  // Doublons potentiels évidents
  ["logiciel comptabilité auto entrepreneur", "logiciel facturation auto entrepreneur"],
  ["logiciel comptabilité gratuit", "meilleur logiciel comptabilité"],
  ["crm gratuit", "comparatif crm"],
  ["crm français", "comparatif crm"],
  ["crm immobilier", "meilleur crm petite entreprise"],
  ["logiciel devis facture", "logiciel facturation gratuit"],
  ["logiciel devis gratuit", "logiciel facturation gratuit"],
  ["logiciel gestion stock", "logiciel gestion pme"],
  ["logiciel gestion stock gratuit", "logiciel gestion tpe"],
  ["logiciel gestion association", "logiciel gestion tpe"],
  ["erp open source", "comparatif erp"],
  ["logiciel paie", "logiciel comptabilité pme"],
  ["logiciel paie gratuit", "logiciel comptabilité pme"],
  ["logiciel note de frais", "logiciel comptabilité pme"],
  ["logiciel caisse enregistreuse", "logiciel facturation certifié"]
];

function getSerpResults(keyword) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(D4S_LOGIN + ':' + D4S_API_KEY).toString('base64');

    const postData = JSON.stringify([{
      keyword: keyword,
      location_code: 2250,
      language_code: "fr",
      depth: 10
    }]);

    const options = {
      hostname: 'api.dataforseo.com',
      path: '/v3/serp/google/organic/live/regular',
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + auth,
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (result.tasks && result.tasks[0] && result.tasks[0].result) {
            const items = result.tasks[0].result[0].items || [];
            const domains = items
              .filter(item => item.type === 'organic')
              .slice(0, 10)
              .map(item => item.domain);
            resolve(domains);
          } else {
            resolve([]);
          }
        } catch(e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function calculateSimilarity(serp1, serp2) {
  if (serp1.length === 0 || serp2.length === 0) return 0;
  const set1 = new Set(serp1);
  const common = serp2.filter(d => set1.has(d));
  return (common.length / Math.max(serp1.length, serp2.length)) * 100;
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('=== ANALYSE SIMILARITÉ SERP (Top 10 Google) ===\n');
  console.log('Comparaison des résultats Google entre mots-clés suggérés et existants...\n');

  const results = [];

  for (const [nouveau, existant] of pairesAComparer) {
    try {
      console.log('Analyse: "' + nouveau + '" vs "' + existant + '"...');

      const serp1 = await getSerpResults(nouveau);
      await sleep(500); // Rate limiting
      const serp2 = await getSerpResults(existant);
      await sleep(500);

      const similarity = calculateSimilarity(serp1, serp2);

      results.push({
        nouveau,
        existant,
        similarity: similarity.toFixed(1),
        serp1: serp1.slice(0, 5),
        serp2: serp2.slice(0, 5)
      });

    } catch (error) {
      console.log('  Erreur: ' + error.message);
    }
  }

  console.log('\n=== RÉSULTATS ===\n');
  console.log('Mot-clé suggéré | Mot-clé existant | Similarité SERP');
  console.log('----------------|------------------|----------------');

  results.sort((a, b) => parseFloat(b.similarity) - parseFloat(a.similarity));

  results.forEach(r => {
    const status = parseFloat(r.similarity) >= 50 ? '⚠️ ' : '✅ ';
    console.log(status + r.nouveau + ' | ' + r.existant + ' | ' + r.similarity + '%');
  });

  console.log('\n=== INTERPRÉTATION ===');
  console.log('> 50% similarité = SERP similaires, risque de cannibalisation');
  console.log('< 50% similarité = SERP différents, OK pour créer la page');

  const doublons = results.filter(r => parseFloat(r.similarity) >= 50);
  const nouveaux = results.filter(r => parseFloat(r.similarity) < 50);

  console.log('\n⚠️  DOUBLONS POTENTIELS (' + doublons.length + '):');
  doublons.forEach(r => console.log('  - ' + r.nouveau + ' (' + r.similarity + '% similaire à "' + r.existant + '")'));

  console.log('\n✅ MOTS-CLÉS VALIDÉS (' + nouveaux.length + '):');
  nouveaux.forEach(r => console.log('  - ' + r.nouveau + ' (' + r.similarity + '% - OK)'));
}

main();
