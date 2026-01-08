/**
 * Script pour vérifier si les pages comparatives existent déjà dans Webflow
 * Usage: WEBFLOW_TOKEN=xxx SITE_ID=xxx node check-webflow-pages.js
 */

const WEBFLOW_TOKEN = process.env.WEBFLOW_TOKEN;
const SITE_ID = process.env.SITE_ID;

if (!WEBFLOW_TOKEN || !SITE_ID) {
  console.error('❌ Variables requises: WEBFLOW_TOKEN et SITE_ID');
  console.log('\nUsage: WEBFLOW_TOKEN=xxx SITE_ID=xxx node check-webflow-pages.js');
  process.exit(1);
}

// Les 10 nouvelles pages à créer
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

async function fetchWebflow(endpoint) {
  const response = await fetch(`https://api.webflow.com/v2${endpoint}`, {
    headers: {
      'Authorization': `Bearer ${WEBFLOW_TOKEN}`,
      'accept': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Webflow API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

async function getCollections() {
  const data = await fetchWebflow(`/sites/${SITE_ID}/collections`);
  return data.collections || [];
}

async function getCollectionItems(collectionId, collectionName) {
  const items = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const data = await fetchWebflow(`/collections/${collectionId}/items?limit=${limit}&offset=${offset}`);
    items.push(...(data.items || []));

    if (!data.items || data.items.length < limit) break;
    offset += limit;
  }

  console.log(`   📦 ${collectionName}: ${items.length} items trouvés`);
  return items;
}

async function main() {
  console.log('🔍 Vérification des pages Webflow...\n');

  // 1. Récupérer les collections
  console.log('1️⃣ Récupération des collections...');
  const collections = await getCollections();
  console.log(`   ✅ ${collections.length} collections trouvées\n`);

  // Afficher les collections
  console.log('   Collections disponibles:');
  collections.forEach(c => {
    console.log(`   - ${c.displayName || c.name} (${c.slug}) [ID: ${c.id}]`);
  });
  console.log('');

  // 2. Chercher dans les collections pertinentes (Pages, Comparatifs, etc.)
  const relevantCollections = collections.filter(c =>
    c.slug?.toLowerCase().includes('page') ||
    c.slug?.toLowerCase().includes('comparatif') ||
    c.displayName?.toLowerCase().includes('page') ||
    c.displayName?.toLowerCase().includes('comparatif')
  );

  if (relevantCollections.length === 0) {
    console.log('⚠️  Aucune collection "Pages" ou "Comparatifs" trouvée.');
    console.log('   Vérification dans TOUTES les collections...\n');
    relevantCollections.push(...collections);
  }

  // 3. Récupérer tous les items
  console.log('2️⃣ Récupération des items...');
  const allItems = [];

  for (const collection of relevantCollections) {
    const items = await getCollectionItems(collection.id, collection.displayName || collection.slug);
    items.forEach(item => {
      allItems.push({
        name: item.fieldData?.name || item.fieldData?.title || 'N/A',
        slug: item.fieldData?.slug || 'N/A',
        collection: collection.displayName || collection.slug
      });
    });
  }

  console.log(`\n   ✅ Total: ${allItems.length} items récupérés\n`);

  // 4. Vérifier les conflits
  console.log('3️⃣ Vérification des conflits...\n');

  const existingSlugs = allItems.map(item => item.slug.toLowerCase());
  const existingNames = allItems.map(item => item.name.toLowerCase());

  const results = {
    canCreate: [],
    alreadyExists: []
  };

  for (const page of pagesToCreate) {
    const slugExists = existingSlugs.some(s =>
      s === page.slug ||
      s.includes(page.slug) ||
      page.slug.includes(s)
    );

    const nameExists = existingNames.some(n =>
      n.includes(page.keyword) ||
      page.keyword.includes(n)
    );

    if (slugExists || nameExists) {
      const match = allItems.find(item =>
        item.slug.toLowerCase().includes(page.slug) ||
        page.slug.includes(item.slug.toLowerCase()) ||
        item.name.toLowerCase().includes(page.keyword) ||
        page.keyword.includes(item.name.toLowerCase())
      );

      results.alreadyExists.push({
        ...page,
        existingItem: match
      });
    } else {
      results.canCreate.push(page);
    }
  }

  // 5. Afficher les résultats
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                    RÉSULTATS DE VÉRIFICATION');
  console.log('═══════════════════════════════════════════════════════════════\n');

  if (results.alreadyExists.length > 0) {
    console.log(`⚠️  PAGES EXISTANTES (${results.alreadyExists.length}):\n`);
    console.log('| Mot-clé | Volume | Page existante | Collection |');
    console.log('|---------|--------|----------------|------------|');
    results.alreadyExists.forEach(p => {
      console.log(`| ${p.keyword} | ${p.volume}/mois | ${p.existingItem?.slug || 'N/A'} | ${p.existingItem?.collection || 'N/A'} |`);
    });
    console.log('');
  }

  if (results.canCreate.length > 0) {
    console.log(`✅ PAGES À CRÉER (${results.canCreate.length}):\n`);
    console.log('| # | Mot-clé | Slug | Volume |');
    console.log('|---|---------|------|--------|');
    results.canCreate.forEach((p, i) => {
      console.log(`| ${i + 1} | ${p.keyword} | ${p.slug} | ${p.volume}/mois |`);
    });
    console.log('');
  }

  // Résumé
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                         RÉSUMÉ');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`✅ Pages à créer:    ${results.canCreate.length}/10`);
  console.log(`⚠️  Pages existantes: ${results.alreadyExists.length}/10`);
  console.log(`📊 Volume potentiel:  ${results.canCreate.reduce((sum, p) => sum + p.volume, 0)}/mois`);
  console.log('═══════════════════════════════════════════════════════════════\n');
}

main().catch(err => {
  console.error('❌ Erreur:', err.message);
  process.exit(1);
});
