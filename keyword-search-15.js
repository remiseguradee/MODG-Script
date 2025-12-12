const https = require('https');

const D4S_LOGIN = "contact@la-refonte.fr";
const D4S_API_KEY = "7f32489c0751a806";

// Nouveaux mots-clés candidats pour le 15ème
const keywords = [
  "logiciel facturation profession libérale",
  "logiciel trésorerie",
  "logiciel gestion commerciale",
  "comparatif logiciel paie",
  "logiciel facturation freelance",
  "crm pme français",
  "logiciel comptabilité association",
  "erp pme",
  "logiciel gestion projet",
  "logiciel recouvrement",
  "logiciel gestion temps",
  "crm artisan",
  "logiciel devis btp",
  "logiciel facturation ecommerce",
  "comparatif logiciel gestion"
];

function searchVolume(keywords) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(D4S_LOGIN + ':' + D4S_API_KEY).toString('base64');

    const postData = JSON.stringify([{
      keywords: keywords,
      location_code: 2250,
      language_code: "fr"
    }]);

    const options = {
      hostname: 'api.dataforseo.com',
      path: '/v3/keywords_data/google_ads/search_volume/live',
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
          resolve(JSON.parse(data));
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

async function main() {
  console.log('=== RECHERCHE 15ème MOT-CLÉ ===\n');

  try {
    const result = await searchVolume(keywords);

    if (result.tasks && result.tasks[0] && result.tasks[0].result) {
      const data = result.tasks[0].result;
      const sorted = data.sort((a, b) => (b.search_volume || 0) - (a.search_volume || 0));

      console.log('Mot-clé | Volume | CPC | Compétition');
      console.log('--------|--------|-----|------------');

      sorted.forEach(item => {
        const kw = item.keyword;
        const vol = item.search_volume || 0;
        const cpc = item.cpc ? item.cpc.toFixed(2) + '€' : '-';
        const comp = item.competition || '-';
        console.log(kw + ' | ' + vol + ' | ' + cpc + ' | ' + comp);
      });

      console.log('\n=== TOP 5 CANDIDATS ===');
      sorted.slice(0, 5).forEach((item, i) => {
        console.log((i+1) + '. ' + item.keyword + ' (' + (item.search_volume || 0) + ' vol/mois)');
      });

    } else {
      console.log('Erreur API:', JSON.stringify(result, null, 2));
    }

  } catch (error) {
    console.error('Erreur:', error.message);
  }
}

main();
