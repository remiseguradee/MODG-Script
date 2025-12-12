const { google } = require('googleapis');
const { GoogleAuth } = require('google-auth-library');
const path = require('path');

// CONFIGURATION
const KEY_FILE_PATH = path.join(__dirname, 'la-refonte-545651c46154.json');
const SCOPES = ['https://www.googleapis.com/auth/webmasters.readonly'];
const TARGET_SITE = 'sc-domain:monoutildegestion.fr'; // Using domain property found in listSites

async function main() {
    try {
        console.log('Authenticating with Google...');
        const auth = new GoogleAuth({
            keyFile: KEY_FILE_PATH,
            scopes: SCOPES,
        });

        const client = await auth.getClient();
        const searchconsole = google.searchconsole({ version: 'v1', auth: client });

        // 1. List Sites
        console.log('\n--- Listing Sites ---');
        const sitesRes = await searchconsole.sites.list();
        const sites = sitesRes.data.siteEntry;
        if (sites && sites.length) {
            console.log('Sites found:');
            sites.forEach(site => console.log(`- ${site.siteUrl} (${site.permissionLevel})`));
        } else {
            console.log('No sites found.');
        }

        // 2. Get Search Analytics
        console.log(`\n--- Fetching Analytics for ${TARGET_SITE} ---`);
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 30 days ago

        const analyticsRes = await searchconsole.searchanalytics.query({
            siteUrl: TARGET_SITE,
            requestBody: {
                startDate: startDate,
                endDate: endDate,
                dimensions: ['date'],
                rowLimit: 5, // Just a sample
            },
        });

        const rows = analyticsRes.data.rows;
        if (rows && rows.length) {
            console.log('Recent Performance (Last 5 days sample):');
            rows.forEach(row => {
                console.log(`Date: ${row.keys[0]} | Clicks: ${row.clicks} | Impressions: ${row.impressions} | CTR: ${(row.ctr * 100).toFixed(2)}% | Pos: ${row.position.toFixed(1)}`);
            });
        } else {
            console.log('No analytics data found for this period.');
        }

    } catch (error) {
        console.error('\n❌ Error connecting to Search Console API:');
        if (error.code === 'ENOENT') {
            console.error(`   Service Account Key file not found at: ${KEY_FILE_PATH}`);
            console.error('   Please place your JSON key file there or update KEY_FILE_PATH in the script.');
        } else {
            console.error('   ' + error.message);
        }
    }
}

main();
