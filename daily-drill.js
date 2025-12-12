const { google } = require('googleapis');
const { GoogleAuth } = require('google-auth-library');
const path = require('path');

const KEY_FILE_PATH = path.join(__dirname, 'la-refonte-545651c46154.json');
const SCOPES = ['https://www.googleapis.com/auth/webmasters.readonly'];
const TARGET_SITE = 'sc-domain:monoutildegestion.fr';

async function main() {
    const auth = new GoogleAuth({
        keyFile: KEY_FILE_PATH,
        scopes: SCOPES,
    });

    const client = await auth.getClient();
    const searchconsole = google.searchconsole({ version: 'v1', auth: client });

    // Derniers 60 jours pour voir la transition oct -> nov
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    console.log('='.repeat(60));
    console.log('DRILL DOWN : Impressions Pages Outils par Jour');
    console.log('='.repeat(60));
    console.log(`Periode: ${startDate} → ${endDate}\n`);

    // Donnees journalieres pour les pages outils
    const res = await searchconsole.searchanalytics.query({
        siteUrl: TARGET_SITE,
        requestBody: {
            startDate,
            endDate,
            dimensions: ['date'],
            dimensionFilterGroups: [{
                filters: [{
                    dimension: 'page',
                    operator: 'contains',
                    expression: '/outils/'
                }]
            }],
        },
    });

    const rows = res.data.rows || [];

    console.log('Date       | Impr. | Clics | Pos   | Graphique');
    console.log('-----------|-------|-------|-------|' + '-'.repeat(50));

    let maxImpressions = Math.max(...rows.map(r => r.impressions));
    let previousImpressions = null;
    let dropDate = null;

    rows.forEach(row => {
        const date = row.keys[0];
        const impressions = row.impressions;
        const clicks = row.clicks;
        const position = row.position.toFixed(1);

        // Barre visuelle proportionnelle
        const barLength = Math.round((impressions / maxImpressions) * 40);
        const bar = '█'.repeat(barLength) + '░'.repeat(40 - barLength);

        // Detecter une chute brutale (>50% en un jour)
        let marker = '';
        if (previousImpressions !== null && impressions < previousImpressions * 0.5) {
            marker = ' ⚠️ CHUTE';
            dropDate = date;
        }

        console.log(`${date} | ${String(impressions).padStart(5)} | ${String(clicks).padStart(5)} | ${position.padStart(5)} | ${bar}${marker}`);
        previousImpressions = impressions;
    });

    console.log('\n' + '='.repeat(60));

    // Calcul des moyennes par semaine
    console.log('\nMoyennes par semaine:');
    const weeks = {};
    rows.forEach(row => {
        const date = new Date(row.keys[0]);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];

        if (!weeks[weekKey]) {
            weeks[weekKey] = { impressions: 0, clicks: 0, count: 0 };
        }
        weeks[weekKey].impressions += row.impressions;
        weeks[weekKey].clicks += row.clicks;
        weeks[weekKey].count++;
    });

    console.log('\nSemaine du    | Impr. Moy/j | Total Impr. | Clics');
    console.log('--------------|-------------|-------------|------');

    let prevWeekImpr = null;
    Object.entries(weeks).sort().forEach(([week, data]) => {
        const avgPerDay = Math.round(data.impressions / data.count);
        let trend = '';
        if (prevWeekImpr !== null) {
            const change = ((data.impressions - prevWeekImpr) / prevWeekImpr) * 100;
            if (change < -30) trend = ` 📉 ${change.toFixed(0)}%`;
            else if (change > 30) trend = ` 📈 +${change.toFixed(0)}%`;
        }
        console.log(`${week} | ${String(avgPerDay).padStart(11)} | ${String(data.impressions).padStart(11)} | ${data.clicks}${trend}`);
        prevWeekImpr = data.impressions;
    });

    if (dropDate) {
        console.log(`\n🚨 ALERTE: Chute detectee le ${dropDate}`);
    }
}

main().catch(console.error);
