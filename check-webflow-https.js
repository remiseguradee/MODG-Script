/**
 * Script pour vérifier les pages Webflow (version https natif)
 */

const https = require('https');

const WEBFLOW_TOKEN = process.env.WEBFLOW_TOKEN;
const SITE_ID = process.env.SITE_ID;

const pagesToCreate = [
  { keyword: "logiciel devis facture", slug: "logiciel-devis-facture", volume: 3600 },
  { keyword: "logiciel gestion commerciale", slug: "logiciel-gestion-commerciale", volume: 2400 },
  { keyword: "crm gratuit", slug: "crm-gratuit", volume: 2400 },
  { keyword: "logiciel comptabilité gratuit", slug: "logiciel-comptabilite-gratuit", volume: 1900 },
  { keyword: "logiciel caisse enregistreuse", slug: "logiciel-caisse-enregistreuse", volume: 1600 },
  { keyword: "logiciel note de frais", slug: "logiciel-note-de-frais", volume: 1600 },
  { keyword: "crm français", slug: "crm-francais", volume: 1300 },
  { keyword: "logiciel gestion stock", slug: "logiciel-gestion-stock", volume: 1000 },
  { keyword: "logiciel paie", slug: "logiciel-paie", volume: 1000 },
  { keyword: "crm immobilier", slug: "crm-immobilier", volume: 880 }
];

function httpsGet(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.webflow.com',
      port: 443,
      path: `/v2${path}`,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${WEBFLOW_TOKEN}`,
        'accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Parse error: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function main() {
  console.log('🔍 Vérification des pages Webflow...\n');

  // 1. Récupérer les collections
  console.log('1️⃣ Récupération des collections...');
  const collectionsData = await httpsGet(`/sites/${SITE_ID}/collections`);
  const collections = collectionsData.collections || [];
  console.log(`   ✅ ${collections.length} collections trouvées\n`);

  collections.forEach(c => {
    console.log(`   - ${c.displayName || c.slug} [${c.id}]`);
  });
  console.log('');

  // 2. Récupérer tous les items de chaque collection
  console.log('2️⃣ Récupération des items...');
  const allItems = [];

  for (const collection of collections) {
    try {
      const itemsData = await httpsGet(`/collections/${collection.id}/items?limit=100`);
      const items = itemsData.items || [];
      console.log(`   📦 ${collection.displayName || collection.slug}: ${items.length} items`);

      items.forEach(item => {
        allItems.push({
          name: item.fieldData?.name || item.fieldData?.title || item.fieldData?.nom || 'N/A',
          slug: item.fieldData?.slug || 'N/A',
          collection: collection.displayName || collection.slug
        });
      });
    } catch (e) {
      console.log(`   ⚠️ ${collection.displayName}: erreur`);
    }
  }

  console.log(`\n   ✅ Total: ${allItems.length} items\n`);

  // 3. Vérifier les conflits
  console.log('3️⃣ Vérification des conflits...\n');

  const results = { canCreate: [], alreadyExists: [] };

  for (const page of pagesToCreate) {
    const match = allItems.find(item => {
      const itemSlug = (item.slug || '').toLowerCase();
      const itemName = (item.name || '').toLowerCase();
      const pageSlug = page.slug.toLowerCase();
      const pageKeyword = page.keyword.toLowerCase();

      return itemSlug === pageSlug ||
             itemSlug.includes(pageSlug) ||
             pageSlug.includes(itemSlug) ||
             itemName.includes(pageKeyword) ||
             pageKeyword.split(' ').every(w => itemName.includes(w));
    });

    if (match) {
      results.alreadyExists.push({ ...page, existingItem: match });
    } else {
      results.canCreate.push(page);
    }
  }

  // 4. Afficher les résultats
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                    RÉSULTATS DE VÉRIFICATION');
  console.log('═══════════════════════════════════════════════════════════════\n');

  if (results.alreadyExists.length > 0) {
    console.log(`⚠️  PAGES EXISTANTES (${results.alreadyExists.length}):\n`);
    results.alreadyExists.forEach(p => {
      console.log(`   ❌ "${p.keyword}" (${p.volume}/mois)`);
      console.log(`      → Existe: "${p.existingItem.name}" [${p.existingItem.slug}] dans ${p.existingItem.collection}`);
    });
    console.log('');
  }

  if (results.canCreate.length > 0) {
    console.log(`✅ PAGES À CRÉER (${results.canCreate.length}):\n`);
    results.canCreate.forEach((p, i) => {
      console.log(`   ${i + 1}. ${p.keyword} → /${p.slug} (${p.volume}/mois)`);
    });
    console.log('');
  }

  // Résumé
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`✅ À créer:     ${results.canCreate.length}/10`);
  console.log(`⚠️  Existantes:  ${results.alreadyExists.length}/10`);
  console.log(`📊 Volume potentiel: ${results.canCreate.reduce((s, p) => s + p.volume, 0)}/mois`);
  console.log('═══════════════════════════════════════════════════════════════');
}

main().catch(err => {
  console.error('❌ Erreur:', err.message);
});
