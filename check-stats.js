const { google } = require('googleapis');

async function main() {
  const auth = new google.auth.GoogleAuth({
    keyFile: '/Users/remisegura/Desktop/La Refonte/DEV/MODG/google-service-account.json',
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly']
  });

  const searchconsole = google.searchconsole({ version: 'v1', auth });

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 30);

  const formatDate = (d) => d.toISOString().split('T')[0];

  // 5 pages comparatif (depuis la présentation)
  const pagesComparatif = [
    'logiciel-de-facturation-sans-abonnement',
    'logiciel-facturation-auto-entrepreneur',
    'comparatif-plateformes-agreees-facturation-electronique',
    'logiciel-de-facturation-certifie-2025',
    'meilleur-logiciel-de-facturation-gratuit'
  ];

  // 10 pages outils (depuis la présentation)
  const pagesOutils = [
    'karotpay', 'invoice-home', 'kananas', 'alobees', 'infast',
    'graneet', 'expensya', 'freebe', 'dougs', 'keobiz'
  ];

  try {
    const response = await searchconsole.searchanalytics.query({
      siteUrl: 'sc-domain:monoutildegestion.fr',
      requestBody: {
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
        dimensions: ['page'],
        rowLimit: 1000
      }
    });

    const rows = response.data.rows || [];

    console.log('=== STATS DES 15 PAGES CRÉÉES (30 derniers jours) ===\n');

    // Pages comparatif
    console.log('--- 5 PAGES COMPARATIF ---');
    let totalComp = { clicks: 0, impressions: 0 };

    pagesComparatif.forEach(slug => {
      const row = rows.find(r => r.keys[0].includes('/comparatif/' + slug));
      if (row) {
        const pos = row.position.toFixed(1);
        console.log(slug + ': ' + row.clicks + ' clics | ' + row.impressions + ' imp | pos ' + pos);
        totalComp.clicks += row.clicks;
        totalComp.impressions += row.impressions;
      } else {
        console.log(slug + ': 0 clics | 0 imp | non indexée');
      }
    });
    console.log('TOTAL COMPARATIF: ' + totalComp.clicks + ' clics | ' + totalComp.impressions + ' impressions\n');

    // Pages outils
    console.log('--- 10 PAGES OUTILS ---');
    let totalOutils = { clicks: 0, impressions: 0 };

    pagesOutils.forEach(slug => {
      const row = rows.find(r => r.keys[0].includes('/outils/' + slug));
      if (row) {
        const pos = row.position.toFixed(1);
        console.log(slug + ': ' + row.clicks + ' clics | ' + row.impressions + ' imp | pos ' + pos);
        totalOutils.clicks += row.clicks;
        totalOutils.impressions += row.impressions;
      } else {
        console.log(slug + ': 0 clics | 0 imp | non indexée');
      }
    });
    console.log('TOTAL OUTILS: ' + totalOutils.clicks + ' clics | ' + totalOutils.impressions + ' impressions\n');

    console.log('=== RÉSUMÉ 15 PAGES ===');
    console.log('Clics: ' + (totalComp.clicks + totalOutils.clicks));
    console.log('Impressions: ' + (totalComp.impressions + totalOutils.impressions));

  } catch (error) {
    console.error('Erreur:', error.message);
  }
}

main();
