const { google } = require('googleapis');

async function main() {
  const auth = new google.auth.GoogleAuth({
    keyFile: '/Users/remisegura/Desktop/La Refonte/DEV/MODG/google-service-account.json',
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly']
  });

  const searchconsole = google.searchconsole({ version: 'v1', auth });

  // Période AVANT la chute (21-26 oct)
  const avantStart = '2025-10-21';
  const avantEnd = '2025-10-26';

  // Période APRÈS la chute (27 oct - 10 nov)
  const apresStart = '2025-10-27';
  const apresEnd = '2025-11-10';

  try {
    console.log('=== ANALYSE DE LA CHUTE D\'IMPRESSIONS ===\n');

    // Données AVANT la chute
    const avant = await searchconsole.searchanalytics.query({
      siteUrl: 'sc-domain:monoutildegestion.fr',
      requestBody: {
        startDate: avantStart,
        endDate: avantEnd,
        dimensions: ['page'],
        rowLimit: 50
      }
    });

    // Données APRÈS la chute
    const apres = await searchconsole.searchanalytics.query({
      siteUrl: 'sc-domain:monoutildegestion.fr',
      requestBody: {
        startDate: apresStart,
        endDate: apresEnd,
        dimensions: ['page'],
        rowLimit: 50
      }
    });

    const avantRows = avant.data.rows || [];
    const apresRows = apres.data.rows || [];

    // Créer un map des données avant
    const avantMap = {};
    avantRows.forEach(row => {
      const page = row.keys[0].replace('https://www.monoutildegestion.fr', '');
      avantMap[page] = {
        impressions: row.impressions,
        clicks: row.clicks,
        position: row.position
      };
    });

    // Créer un map des données après
    const apresMap = {};
    apresRows.forEach(row => {
      const page = row.keys[0].replace('https://www.monoutildegestion.fr', '');
      apresMap[page] = {
        impressions: row.impressions,
        clicks: row.clicks,
        position: row.position
      };
    });

    // Calculer les différences
    const allPages = new Set([...Object.keys(avantMap), ...Object.keys(apresMap)]);
    const diffs = [];

    allPages.forEach(page => {
      const av = avantMap[page] || { impressions: 0, clicks: 0, position: 0 };
      const ap = apresMap[page] || { impressions: 0, clicks: 0, position: 0 };

      const impDiff = ap.impressions - av.impressions;
      const impPct = av.impressions > 0 ? ((impDiff / av.impressions) * 100) : (ap.impressions > 0 ? 100 : 0);

      diffs.push({
        page,
        avantImp: av.impressions,
        apresImp: ap.impressions,
        diff: impDiff,
        pct: impPct,
        avantPos: av.position,
        apresPos: ap.position
      });
    });

    // Trier par perte d'impressions (plus grosse perte en premier)
    diffs.sort((a, b) => a.diff - b.diff);

    console.log('Période AVANT: ' + avantStart + ' à ' + avantEnd);
    console.log('Période APRÈS: ' + apresStart + ' à ' + apresEnd);
    console.log('\n--- PAGES LES PLUS IMPACTÉES (Top 20) ---\n');
    console.log('Page | Avant | Après | Diff | % | Pos avant → après');
    console.log('-----|-------|-------|------|---|------------------');

    diffs.slice(0, 20).forEach(d => {
      const posChange = d.avantPos > 0 && d.apresPos > 0
        ? d.avantPos.toFixed(1) + ' → ' + d.apresPos.toFixed(1)
        : '-';
      console.log(d.page.substring(0, 50) + ' | ' + d.avantImp + ' | ' + d.apresImp + ' | ' + d.diff + ' | ' + d.pct.toFixed(0) + '% | ' + posChange);
    });

    // Totaux
    const totalAvant = avantRows.reduce((sum, r) => sum + r.impressions, 0);
    const totalApres = apresRows.reduce((sum, r) => sum + r.impressions, 0);
    const totalDiff = totalApres - totalAvant;
    const totalPct = ((totalDiff / totalAvant) * 100).toFixed(1);

    console.log('\n--- RÉSUMÉ GLOBAL ---');
    console.log('Impressions AVANT (21-26 oct): ' + totalAvant);
    console.log('Impressions APRÈS (27 oct - 10 nov): ' + totalApres);
    console.log('Différence: ' + totalDiff + ' (' + totalPct + '%)');

    // Analyser par type de page
    console.log('\n--- ANALYSE PAR TYPE DE PAGE ---');

    const types = {
      outils: diffs.filter(d => d.page.includes('/outils/')),
      comparatif: diffs.filter(d => d.page.includes('/comparatif/')),
      autres: diffs.filter(d => !d.page.includes('/outils/') && !d.page.includes('/comparatif/'))
    };

    Object.keys(types).forEach(type => {
      const pages = types[type];
      const avSum = pages.reduce((s, p) => s + p.avantImp, 0);
      const apSum = pages.reduce((s, p) => s + p.apresImp, 0);
      const diff = apSum - avSum;
      console.log(type.toUpperCase() + ': ' + avSum + ' → ' + apSum + ' (' + diff + ')');
    });

  } catch (error) {
    console.error('Erreur:', error.message);
  }
}

main();
