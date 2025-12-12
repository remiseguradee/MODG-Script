const https = require('https');

const D4S_LOGIN = "contact@la-refonte.fr";
const D4S_API_KEY = "7f32489c0751a806";

const paires = [
  ["logiciel gestion commerciale", "logiciel gestion pme"],
  ["logiciel gestion commerciale", "logiciel gestion tpe"],
  ["logiciel gestion commerciale", "comparatif erp"]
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
  console.log('=== VERIFICATION SERP "logiciel gestion commerciale" ===\n');

  for (const [nouveau, existant] of paires) {
    const serp1 = await getSerpResults(nouveau);
    await sleep(500);
    const serp2 = await getSerpResults(existant);
    await sleep(500);

    const similarity = calculateSimilarity(serp1, serp2);
    const status = similarity >= 50 ? '!!' : 'OK';
    console.log(status + ' vs "' + existant + '": ' + similarity.toFixed(1) + '% similarite');
  }

  console.log('\n-> Si < 50% sur toutes les comparaisons, le mot-cle est valide !');
}

main();
