const { google } = require('googleapis');

async function main() {
  const auth = new google.auth.GoogleAuth({
    keyFile: '/Users/remisegura/Desktop/La Refonte/DEV/MODG/google-service-account.json',
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly']
  });

  const searchconsole = google.searchconsole({ version: 'v1', auth });

  // Période AVANT la chute (21-26 oct) - pic d'impressions
  const avantStart = '2025-10-21';
  const avantEnd = '2025-10-26';

  // Période récente (derniers 14 jours)
  const now = new Date();
  const recentEnd = new Date(now);
  recentEnd.setDate(now.getDate() - 3); // 3 jours de délai Search Console
  const recentStart = new Date(recentEnd);
  recentStart.setDate(recentEnd.getDate() - 14);

  const formatDate = (d) => d.toISOString().split('T')[0];

  try {
    console.log('=== ANALYSE MICRO DES PAGES /outils/ ===\n');

    // Données AVANT la chute
    const avant = await searchconsole.searchanalytics.query({
      siteUrl: 'sc-domain:monoutildegestion.fr',
      requestBody: {
        startDate: avantStart,
        endDate: avantEnd,
        dimensions: ['page'],
        dimensionFilterGroups: [{
          filters: [{
            dimension: 'page',
            operator: 'contains',
            expression: '/outils/'
          }]
        }],
        rowLimit: 200
      }
    });

    // Données récentes
    const recent = await searchconsole.searchanalytics.query({
      siteUrl: 'sc-domain:monoutildegestion.fr',
      requestBody: {
        startDate: formatDate(recentStart),
        endDate: formatDate(recentEnd),
        dimensions: ['page'],
        dimensionFilterGroups: [{
          filters: [{
            dimension: 'page',
            operator: 'contains',
            expression: '/outils/'
          }]
        }],
        rowLimit: 200
      }
    });

    const avantRows = avant.data.rows || [];
    const recentRows = recent.data.rows || [];

    // Créer les maps
    const avantMap = {};
    avantRows.forEach(row => {
      const page = row.keys[0].replace('https://www.monoutildegestion.fr/outils/', '');
      avantMap[page] = {
        impressions: row.impressions,
        clicks: row.clicks,
        position: row.position,
        ctr: row.ctr
      };
    });

    const recentMap = {};
    recentRows.forEach(row => {
      const page = row.keys[0].replace('https://www.monoutildegestion.fr/outils/', '');
      recentMap[page] = {
        impressions: row.impressions,
        clicks: row.clicks,
        position: row.position,
        ctr: row.ctr
      };
    });

    // Analyser toutes les pages
    const allPages = new Set([...Object.keys(avantMap), ...Object.keys(recentMap)]);
    const analysis = [];

    allPages.forEach(page => {
      const av = avantMap[page] || { impressions: 0, clicks: 0, position: 100, ctr: 0 };
      const re = recentMap[page] || { impressions: 0, clicks: 0, position: 100, ctr: 0 };

      const impLoss = av.impressions - re.impressions;
      const posChange = re.position - av.position; // positif = dégradation

      // Score de priorité : combiner perte d'impressions et potentiel (position avant)
      // Plus le score est élevé, plus la page est prioritaire
      let priority = 0;
      if (av.impressions > 0) {
        priority = (impLoss * 2) + (av.impressions * 0.5);
        if (av.position < 20) priority += 50; // Bonus si bonne position avant
        if (re.impressions === 0) priority += 30; // Bonus si page disparue
      }

      analysis.push({
        page,
        avantImp: av.impressions,
        recentImp: re.impressions,
        impLoss,
        avantPos: av.position,
        recentPos: re.position,
        posChange,
        avantClicks: av.clicks,
        recentClicks: re.clicks,
        priority: Math.round(priority)
      });
    });

    // Trier par priorité
    analysis.sort((a, b) => b.priority - a.priority);

    console.log('Période AVANT: ' + avantStart + ' à ' + avantEnd + ' (pic)');
    console.log('Période RÉCENTE: ' + formatDate(recentStart) + ' à ' + formatDate(recentEnd));
    console.log('\n--- TOP 30 PAGES À RÉINDEXER EN PRIORITÉ ---\n');

    console.log('# | Page | Imp avant | Imp récent | Perte | Pos avant | Pos récent | Priorité');
    console.log('--|------|-----------|------------|-------|-----------|------------|----------');

    analysis.slice(0, 30).forEach((d, i) => {
      const posAv = d.avantPos < 100 ? d.avantPos.toFixed(1) : '-';
      const posRe = d.recentPos < 100 ? d.recentPos.toFixed(1) : '-';
      const status = d.recentImp === 0 ? ' [DISPARUE]' : '';
      console.log((i+1) + ' | ' + d.page + status + ' | ' + d.avantImp + ' | ' + d.recentImp + ' | -' + d.impLoss + ' | ' + posAv + ' | ' + posRe + ' | ' + d.priority);
    });

    // Catégoriser
    console.log('\n--- CATÉGORISATION ---\n');

    const disparues = analysis.filter(p => p.avantImp > 10 && p.recentImp === 0);
    const degradees = analysis.filter(p => p.recentImp > 0 && p.impLoss > 20);
    const stables = analysis.filter(p => p.recentImp > 0 && Math.abs(p.impLoss) <= 20);

    console.log('PAGES DISPARUES (avant > 10 imp, maintenant 0): ' + disparues.length);
    disparues.slice(0, 10).forEach(p => console.log('  - ' + p.page + ' (' + p.avantImp + ' imp avant)'));

    console.log('\nPAGES DÉGRADÉES (perte > 20 imp): ' + degradees.length);
    degradees.slice(0, 10).forEach(p => console.log('  - ' + p.page + ' (' + p.avantImp + ' → ' + p.recentImp + ')'));

    console.log('\nPAGES STABLES: ' + stables.length);

    // Recommandations
    console.log('\n--- RECOMMANDATIONS PRIORITAIRES ---\n');
    console.log('Pages à réindexer en PREMIER (top 10):');
    analysis.slice(0, 10).forEach((p, i) => {
      const reason = p.recentImp === 0 ? 'Page disparue' : 'Forte perte';
      console.log((i+1) + '. /outils/' + p.page + ' - ' + reason + ' (priorité: ' + p.priority + ')');
    });

  } catch (error) {
    console.error('Erreur:', error.message);
  }
}

main();
