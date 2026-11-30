require('dotenv').config();
const path = require('path');
process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(__dirname, 'serviceAccountKey.json');

const express = require('express');
const cors = require('cors');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const UAParser = require('ua-parser-js');
const { isDomainAllowed } = require('./utils/helpers');

const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const PORT = process.env.PORT || 5000;
const API_URL = process.env.API_URL;
const serverUrl = API_URL.includes('localhost') ? `${API_URL}:${PORT}` : API_URL;

initializeApp();
const db = getFirestore();

const app = express();
app.use(cors());
app.use(express.json());

//Allow browsers to serve static files from the public folder (e.g., http://localhost:5000/tracker.js).
app.use(express.static('public'));

/**
 * @swagger
 * /api/visit:
 *   post:
 *     summary: Record and update website visitor count
 *     parameters:
 *       - in: header
 *         name: x-forwarded-for
 *         required: false
 *         schema:
 *           type: string
 *           example: "203.0.113.195"
 *         description: IP Address ของผู้เข้าชม (ไม่ใส่จะใช้ IP ของเครื่องที่ยิง)
 *       - in: header
 *         name: user-agent
 *         required: false
 *         schema:
 *           type: string
 *           example: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1"
 *         description: ข้อมูลเบราว์เซอร์และอุปกรณ์ (ไม่ใส่เบราว์เซอร์จะส่งค่าจริงไปให้)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - webId
 *               - domain
 *             properties:
 *               webId:
 *                 type: string
 *                 example: "WEB-1795920054553"
 *               domain:
 *                 type: string
 *                 example: "www.auplus.com"
 *     responses:
 *       200:
 *         description: บันทึกข้อมูลสำเร็จและส่งยอดผู้เข้าชมล่าสุดกลับไป
 *       400:
 *         description: ข้อมูลที่ส่งมาไม่ครบ (เช่น ไม่พบ webId)
 *       403:
 *         description: Domain นี้ไม่ได้รับอนุญาตให้ใช้งาน
 *       404:
 *         description: ไม่พบรหัสเว็บไซต์นี้ในระบบ
 *       500:
 *         description: เกิดข้อผิดพลาดที่เซิร์ฟเวอร์
 */
app.post('/api/visit', async (req, res) => {
    try {
        const { webId, domain } = req.body;
        if (!webId) {
            return res.status(400).json({ success: false, message: 'Website ID not found' });
        }

        const webRef = db.collection('websites').doc(webId);
        const webSnap = await webRef.get();

        if (!webSnap.exists) {
            return res.status(404).json({ success: false, message: 'This Website ID was not found in the system' });
        }

        const webData = webSnap.data();

        if (!isDomainAllowed(domain, webData.allowedDomains)) {
            return res.status(403).json({ success: false, message: `Domain not allowed: ${domain}` });
        }

        const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Unknown';
        const ipAddress = rawIp === '::1' ? '127.0.0.1' : rawIp.replace('::ffff:', '');
        const parser = new UAParser(req.headers['user-agent']);
        const device = parser.getDevice().type || 'Desktop';
        const browser = parser.getBrowser().name || 'Unknown';

        await db.collection('page_visits').add({
            websiteId: webId,
            website: webData.website,
            domain: domain,
            ipAddress: ipAddress,
            device: device,
            browser: browser,
            visitedAt: FieldValue.serverTimestamp(),
        });

        await webRef.update({
            totalVisits: FieldValue.increment(1),
        });

        res.json({
            success: true,
            totalVisits: (webData.totalVisits || 0) + 1,
        });

    } catch (error) {
        console.error('Error:: ', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Visitor Tracker API',
            version: '1.0.0',
            description: 'Website Visitor Counter API',
        },
        servers: [
            {
                url: serverUrl,
            },
        ],
    },
    apis: ['./server.js'],
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

app.listen(PORT, () => {
    console.log(`Server is running on ${serverUrl}`);
    console.log(`Swagger Docs available at ${serverUrl}/api-docs`);
});

