const { google } = require('googleapis');
const { GoogleAuth } = require('google-auth-library');
const path = require('path');

// CONFIGURATION
const KEY_FILE_PATH = path.join(__dirname, 'la-refonte-545651c46154.json');
const SCOPES = ['https://www.googleapis.com/auth/webmasters.readonly'];
const TARGET_SITE = 'sc-domain:monoutildegestion.fr';

async function main() {
    try {
        const auth = new GoogleAuth({
            keyFile: KEY_FILE_PATH,
            scopes: SCOPES,
        });

        const client = await auth.getClient();
        const searchconsole = google.searchconsole({ version: 'v1', auth: client });

        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 90 days

        console.log(`Analyzing data for ${TARGET_SITE} from ${startDate} to ${endDate}\n`);

        // 5. Trend Analysis (Monthly)
        const trendRes = await searchconsole.searchanalytics.query({
            siteUrl: TARGET_SITE,
            requestBody: {
                startDate,
                endDate,
                dimensions: ['date'],
            },
        });

        console.log('### Monthly Trends');
        const trendRows = trendRes.data.rows || [];
        const months = {};

        trendRows.forEach(row => {
            const month = row.keys[0].substring(0, 7); // YYYY-MM
            if (!months[month]) {
                months[month] = { clicks: 0, impressions: 0, count: 0 };
            }
            months[month].clicks += row.clicks;
            months[month].impressions += row.impressions;
            months[month].count++;
        });

        for (const [month, data] of Object.entries(months).sort()) {
            console.log(`- ${month}: Clicks: ${data.clicks}, Impressions: ${data.impressions}`);
        }
        console.log('');

        // Fetch all pages (limit 500 for sample)
        const pagesRes = await searchconsole.searchanalytics.query({
            siteUrl: TARGET_SITE,
            requestBody: {
                startDate,
                endDate,
                dimensions: ['page'],
                rowLimit: 500,
            },
        });

        const rows = pagesRes.data.rows || [];
        console.log(`Fetched ${rows.length} pages for analysis.\n`);

        const categories = {
            'Homepage': { regex: /^https:\/\/www\.monoutildegestion\.fr\/$/, clicks: 0, impressions: 0, positionSum: 0, count: 0 },
            'Tools (/outils/)': { regex: /\/outils\//, clicks: 0, impressions: 0, positionSum: 0, count: 0 },
            'Comparisons (/comparatif/)': { regex: /\/comparatif\//, clicks: 0, impressions: 0, positionSum: 0, count: 0 },
            'Other': { regex: /.*/, clicks: 0, impressions: 0, positionSum: 0, count: 0 }
        };

        rows.forEach(row => {
            const url = row.keys[0];
            let matched = false;

            for (const [name, data] of Object.entries(categories)) {
                if (name !== 'Other' && data.regex.test(url)) {
                    data.clicks += row.clicks;
                    data.impressions += row.impressions;
                    data.positionSum += row.position;
                    data.count++;
                    matched = true;
                    break;
                }
            }

            if (!matched) {
                categories['Other'].clicks += row.clicks;
                categories['Other'].impressions += row.impressions;
                categories['Other'].positionSum += row.position;
                categories['Other'].count++;
            }
        });

        console.log('### Performance by Template');
        for (const [name, data] of Object.entries(categories)) {
            if (data.count > 0) {
                const avgCtr = data.impressions > 0 ? (data.clicks / data.impressions) * 100 : 0;
                const avgPos = data.positionSum / data.count;
                console.log(`\n**${name}** (${data.count} pages)`);
                console.log(`- Clicks: ${data.clicks}`);
                console.log(`- Impressions: ${data.impressions}`);
                console.log(`- CTR: ${avgCtr.toFixed(2)}%`);
                console.log(`- Avg Pos: ${avgPos.toFixed(1)}`);
            }
        }

        // ============================================================
        // FOCUS: Evolution des performances des pages OUTILS
        // ============================================================
        console.log('\n' + '='.repeat(60));
        console.log('### FOCUS: Evolution des Pages Outils (/outils/)');
        console.log('='.repeat(60));

        // Requete pour les pages outils avec dimension date
        const toolsEvolutionRes = await searchconsole.searchanalytics.query({
            siteUrl: TARGET_SITE,
            requestBody: {
                startDate,
                endDate,
                dimensions: ['date', 'page'],
                dimensionFilterGroups: [{
                    filters: [{
                        dimension: 'page',
                        operator: 'contains',
                        expression: '/outils/'
                    }]
                }],
                rowLimit: 5000,
            },
        });

        const toolsRows = toolsEvolutionRes.data.rows || [];

        // Aggregation mensuelle pour les pages outils
        const toolsMonthly = {};
        const toolPagePerformance = {};

        toolsRows.forEach(row => {
            const date = row.keys[0];
            const page = row.keys[1];
            const month = date.substring(0, 7);

            // Aggregation mensuelle globale outils
            if (!toolsMonthly[month]) {
                toolsMonthly[month] = { clicks: 0, impressions: 0, positionSum: 0, count: 0 };
            }
            toolsMonthly[month].clicks += row.clicks;
            toolsMonthly[month].impressions += row.impressions;
            toolsMonthly[month].positionSum += row.position;
            toolsMonthly[month].count++;

            // Performance par page outil individuelle
            if (!toolPagePerformance[page]) {
                toolPagePerformance[page] = {};
            }
            if (!toolPagePerformance[page][month]) {
                toolPagePerformance[page][month] = { clicks: 0, impressions: 0, positionSum: 0, count: 0 };
            }
            toolPagePerformance[page][month].clicks += row.clicks;
            toolPagePerformance[page][month].impressions += row.impressions;
            toolPagePerformance[page][month].positionSum += row.position;
            toolPagePerformance[page][month].count++;
        });

        // Affichage evolution mensuelle des pages outils
        console.log('\n#### Evolution Mensuelle des Pages Outils');
        console.log('| Mois | Clics | Impressions | CTR | Pos Moy | Delta Impr. |');
        console.log('|------|-------|-------------|-----|---------|-------------|');

        const sortedMonths = Object.keys(toolsMonthly).sort();
        let previousImpressions = null;

        sortedMonths.forEach(month => {
            const data = toolsMonthly[month];
            const ctr = data.impressions > 0 ? (data.clicks / data.impressions) * 100 : 0;
            const avgPos = data.count > 0 ? data.positionSum / data.count : 0;

            let delta = '-';
            if (previousImpressions !== null) {
                const change = ((data.impressions - previousImpressions) / previousImpressions) * 100;
                delta = change >= 0 ? `+${change.toFixed(0)}%` : `${change.toFixed(0)}%`;
                if (change < -20) delta = `📉 ${delta}`;
                else if (change > 20) delta = `📈 ${delta}`;
            }

            console.log(`| ${month} | ${data.clicks} | ${data.impressions} | ${ctr.toFixed(2)}% | ${avgPos.toFixed(1)} | ${delta} |`);
            previousImpressions = data.impressions;
        });

        // Top 10 pages outils avec leur evolution
        console.log('\n#### Top 10 Pages Outils (par impressions totales)');

        const pagesSummary = Object.entries(toolPagePerformance).map(([page, monthlyData]) => {
            const total = { clicks: 0, impressions: 0, positionSum: 0, count: 0 };
            Object.values(monthlyData).forEach(m => {
                total.clicks += m.clicks;
                total.impressions += m.impressions;
                total.positionSum += m.positionSum;
                total.count += m.count;
            });
            return { page, total, monthlyData };
        });

        pagesSummary.sort((a, b) => b.total.impressions - a.total.impressions);

        console.log('\n| Page | Clics | Impr. | CTR | Pos | Evolution |');
        console.log('|------|-------|-------|-----|-----|-----------|');

        pagesSummary.slice(0, 10).forEach(({ page, total, monthlyData }) => {
            const shortPage = page.replace('https://www.monoutildegestion.fr', '');
            const ctr = total.impressions > 0 ? (total.clicks / total.impressions) * 100 : 0;
            const avgPos = total.count > 0 ? total.positionSum / total.count : 0;

            // Calculer evolution entre premier et dernier mois
            const months = Object.keys(monthlyData).sort();
            let evolution = '-';
            if (months.length >= 2) {
                const first = monthlyData[months[0]].impressions;
                const last = monthlyData[months[months.length - 1]].impressions;
                if (first > 0) {
                    const change = ((last - first) / first) * 100;
                    evolution = change >= 0 ? `+${change.toFixed(0)}%` : `${change.toFixed(0)}%`;
                    if (change < -50) evolution = `🔴 ${evolution}`;
                    else if (change < -20) evolution = `🟠 ${evolution}`;
                    else if (change > 50) evolution = `🟢 ${evolution}`;
                }
            }

            console.log(`| ${shortPage} | ${total.clicks} | ${total.impressions} | ${ctr.toFixed(2)}% | ${avgPos.toFixed(1)} | ${evolution} |`);
        });

        // Analyse des causes possibles
        console.log('\n#### Analyse des Causes Possibles');

        // Detecter les tendances
        const lastMonth = sortedMonths[sortedMonths.length - 1];
        const previousMonth = sortedMonths[sortedMonths.length - 2];

        if (previousMonth && lastMonth) {
            const lastData = toolsMonthly[lastMonth];
            const prevData = toolsMonthly[previousMonth];
            const impressionChange = ((lastData.impressions - prevData.impressions) / prevData.impressions) * 100;
            const positionChange = (lastData.positionSum / lastData.count) - (prevData.positionSum / prevData.count);
            const ctrCurrent = lastData.impressions > 0 ? (lastData.clicks / lastData.impressions) * 100 : 0;
            const ctrPrev = prevData.impressions > 0 ? (prevData.clicks / prevData.impressions) * 100 : 0;
            const ctrChange = ctrCurrent - ctrPrev;

            console.log(`\n**Comparaison ${previousMonth} vs ${lastMonth}:**`);
            console.log(`- Impressions: ${impressionChange >= 0 ? '+' : ''}${impressionChange.toFixed(1)}%`);
            console.log(`- Position moyenne: ${positionChange >= 0 ? '+' : ''}${positionChange.toFixed(1)} positions`);
            console.log(`- CTR: ${ctrChange >= 0 ? '+' : ''}${ctrChange.toFixed(2)} points`);

            console.log('\n**Hypotheses explicatives:**');

            if (impressionChange < -30) {
                console.log('\n🔴 **Baisse significative des impressions detectee:**');
                if (positionChange > 5) {
                    console.log('   - Degradation du positionnement moyen → pages moins visibles dans les SERPs');
                    console.log('   - Cause possible: Mise a jour algorithmique Google ou concurrence accrue');
                }
                console.log('   - Verifier: Couverture indexation dans Search Console');
                console.log('   - Verifier: Erreurs 404/500 sur les pages outils');
                console.log('   - Verifier: Problemes de crawl (robots.txt, balises noindex)');
                console.log('   - Verifier: Saisonnalite des recherches (baisse naturelle?)');
            }

            if (ctrChange < -0.5) {
                console.log('\n🟠 **Baisse du CTR detectee:**');
                console.log('   - Les meta-titres/descriptions ne sont peut-etre plus attractifs');
                console.log('   - La concurrence affiche peut-etre des rich snippets plus visibles');
                console.log('   - Action: Auditer les balises title et meta description des pages outils');
            }

            if (positionChange > 3) {
                console.log('\n🟡 **Degradation du positionnement:**');
                console.log('   - Perte moyenne de ' + positionChange.toFixed(1) + ' positions');
                console.log('   - Causes possibles:');
                console.log('     * Contenu devenu obsolete (dates, versions logiciels)');
                console.log('     * Nouveaux concurrents mieux positionnes');
                console.log('     * Manque de backlinks recents');
                console.log('     * Core Web Vitals degradees');
            }

            // Pages avec les plus fortes baisses
            const decliningPages = pagesSummary.filter(p => {
                const months = Object.keys(p.monthlyData).sort();
                if (months.length < 2) return false;
                const first = p.monthlyData[months[0]].impressions;
                const last = p.monthlyData[months[months.length - 1]].impressions;
                return first > 10 && ((last - first) / first) < -0.5;
            });

            if (decliningPages.length > 0) {
                console.log('\n⚠️ **Pages outils en forte baisse (>50% impressions):**');
                decliningPages.slice(0, 5).forEach(p => {
                    const shortPage = p.page.replace('https://www.monoutildegestion.fr', '');
                    console.log(`   - ${shortPage}`);
                });
                console.log('   → Priorite: Mettre a jour le contenu de ces pages');
            }
        }

    } catch (error) {
        console.error('Error:', error.message);
    }
}

main();
